import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import {
  catalog,
  totals,
  parseAmount,
  interactions,
  closest,
  canonical,
  classification,
  doseRanges,
  dots,
  info,
} from "../src/substances.ts";
import { curves, span, heightAt } from "../src/curves.ts";
import { decodeBackup, merge } from "../src/store.ts";
import { empty, reconcile } from "../src/reconcile.ts";
const r = {
  id: "a",
  substance: "Caffeine",
  route: "oral",
  time: "2026-01-01T23:00",
  notes: "",
  amount: "10 mg",
};
const second = { ...r, id: "b", time: "2026-01-02T01:00" };
const hour = 3600000;
test("o catálogo portátil corresponde à fonte Swift", () => {
  const source = JSON.parse(
    readFileSync("../PsychonautWiki Journal/substances.json"),
  );
  assert.deepEqual(catalog, source.substances);
  assert.equal(catalog.length, 289);
  assert.equal(catalog.flatMap((s) => s.roas).length, 401);
  assert.equal(
    catalog.filter((s) => s.roas.some((r) => r.duration)).length,
    281,
  );
  assert.equal(canonical("cafeína"), r.substance);
});
test("faixas de dose usam os mesmos limites da classificação do diário", () => {
  const scale = info(r).dose;
  assert.deepEqual(doseRanges(scale), [
    { level: 0, label: "Limiar", max: 10 },
    { level: 1, label: "Leve", min: 10, max: 50 },
    { level: 2, label: "Comum", min: 50, max: 150 },
    { level: 3, label: "Forte", min: 150, max: 500 },
    { level: 4, label: "Pesada", min: 500 },
  ]);
  for (const { roas } of catalog)
    for (const { dose } of roas)
      for (const { level, min, max } of doseRanges(dose)) {
        const a = { unit: dose.units, value: min ?? max / 2 };
        assert.equal(classification(a, dose), level);
        if (max != null)
          assert.notEqual(classification({ ...a, value: max }, dose), level);
      }
});
test("faixas incompletas mantêm apenas intervalos conhecidos", () => {
  const scale = { units: "mg", commonMin: 0.5, strongMin: 2 };
  assert.deepEqual(doseRanges(scale), [
    { level: 2, label: "Comum", min: 0.5, max: 2 },
  ]);
  assert.deepEqual(doseRanges({ units: "g", lightMin: 1, heavyMin: 5 }), [
    { level: 0, label: "Limiar", max: 1 },
    { level: 4, label: "Pesada", min: 5 },
  ]);
});
test("sem escala para referências ausentes, inválidas ou fora de ordem", () => {
  assert.deepEqual(doseRanges(), []);
  assert.deepEqual(doseRanges({ units: "mg" }), []);
  assert.deepEqual(doseRanges({ units: " ", lightMin: 1 }), []);
  for (const heavyMin of [-1, 0, 1, 2, NaN, Infinity])
    assert.deepEqual(doseRanges({ units: "mg", lightMin: 2, heavyMin }), []);
});
test("soma somente registros próprios com a mesma via e unidade", () => {
  assert.deepEqual(totals([r]), []);
  assert.deepEqual(totals([r, { ...second, consumer: "outra pessoa" }]), []);
  assert.equal(totals([r, second])[0].amount.value, 20);
  assert.equal(
    totals([r, { ...second, amount: "1 g" }])[0].amount.value,
    undefined,
  );
  assert.equal(
    totals([r, { ...second, amount: "" }])[0].amount.value,
    undefined,
  );
  assert.equal(totals([r, { ...second, route: "inhaled" }]).length, 2);
  const a = totals([r, { ...second, amount: "~ 2,5 ± 0,5 mg" }])[0].amount;
  assert.equal(a.value, 12.5);
  assert.equal(a.estimate, true);
  assert.equal(a.deviation, 0.5);
  assert.equal(dots(parseAmount(r), info(r).dose), 1);
  assert.equal(
    dots(parseAmount({ ...r, amount: "1 porção" }), info(r).dose),
    undefined,
  );
});
test("curva completa, atrasos, intervalo e registros repetidos sobre a meia-noite", () => {
  const a = curves([r])[0],
    b = curves([second])[0],
    both = curves([r, second]);
  assert(a.full);
  assert.equal(both.length, 1);
  assert.equal(both[0].markers.length, 2);
  assert.equal(curves([r, second], true).length, 2);
  assert.equal(curves([r, { ...second, route: "insufflated" }]).length, 2);
  assert.equal(a.points[1][0] - a.start, 7.5 * 60000);
  const x = b.start + hour;
  assert(
    Math.abs(
      heightAt(both[0].points, x) -
        heightAt(a.points, x) -
        heightAt(b.points, x),
    ) < 1e-8,
  );
  const spread = curves([{ ...r, endTime: second.time }])[0];
  assert.equal(spread.points.at(-1)[0] - a.points.at(-1)[0], 2 * hour);
  assert.equal(
    curves([{ ...r, delay: 1.5 }])[0].points.at(-1)[0] - a.points.at(-1)[0],
    1.5 * hour,
  );
});
test("curva parcial, desconhecida e validação de faixas", () => {
  assert(curves([{ ...r, substance: "2-Aminoindane" }])[0].dashedFrom);
  assert.equal(curves([{ ...r, substance: "Exemplo" }])[0].points.length, 1);
  assert.equal(span({ min: 1, max: 2, units: "days" }), 36 * hour);
  assert.equal(span({ max: 1, units: "days" }), undefined);
  assert.equal(span({ min: 2, max: 1, units: "days" }), undefined);
  for (const substance of catalog)
    for (const route of substance.roas) {
      const shape = curves([
        { ...r, substance: substance.name, route: route.name },
      ])[0];
      assert(shape.points.flat().every(Number.isFinite));
    }
});
test("alertas bidirecionais e por classe do catálogo", () => {
  const check = (a, b) =>
    interactions([a, b].map((substance) => ({ ...r, substance })))[0]?.level;
  assert.equal(check("MDMA", "Tramadol"), "dangerous");
  assert.equal(check("Tramadol", "MDMA"), "dangerous");
  assert.equal(check("Caffeine", "MDMA"), "uncertain");
  assert.equal(check("Amphetamine", "Dextromethorphan"), "unsafe");
  assert.equal(check("Exemplo", "Exemplo B"), undefined);
});
test("agrupamento iOS usa início menos 3h, início mais 15h e último mais 3h", () => {
  const e = { records: [r, second] };
  assert.equal(closest([e], "2026-01-01T20:00"), e);
  assert.equal(closest([e], "2026-01-01T19:59"), undefined);
  assert.equal(closest([e], "2026-01-02T14:00"), e);
  assert.equal(closest([e], "2026-01-02T14:01"), undefined);
});
for (const [file, n] of [
  ["LegalSample", 16],
  ["SampleData", 40],
  ["JournalBig", 5001],
]) {
  test("importação sem duplicatas · " + file, async () => {
    const raw = readFileSync("../Sample Files/" + file + ".json", "utf8");
    const data = await decodeBackup(raw, "");
    assert.equal(data.experiences.length, n);
    assert.equal(new Set(data.experiences.map((e) => e.id)).size, n);
    assert.equal(
      merge(data, await decodeBackup(raw, "")).experiences.length,
      n,
    );
    assert.equal(
      data.experiences.flatMap((e) => e.records).length,
      JSON.parse(raw).experiences.flatMap((e) => e.ingestions).length,
    );
    if (file === "SampleData")
      assert(data.experiences.some((e) => e.events.some((v) => v.time === "")));
  });
}
test("preferências offline independentes", () => {
  const next = reconcile(
    empty,
    { ...empty, settings: { detailed: true } },
    { ...empty, settings: { individual: true } },
  );
  assert.deepEqual(next.settings, { detailed: true, individual: true });
});
test("unidades do iOS preservam quantidade original e incerteza sem inventar uma conversão", async () => {
  const intake = {
    time: 1767000000000,
    substanceName: "Teste",
    dose: 2,
    units: "mg",
    isDoseAnEstimate: true,
    estimatedDoseStandardDeviation: 0.5,
  };
  const file = {
    customUnits: [
      {
        id: 1,
        unit: "item",
        unitPlural: "itens",
        originalUnit: "mg",
        dose: 3,
        isEstimate: true,
        estimatedDoseStandardDeviation: 1,
      },
      {
        id: 2,
        unit: "item",
        unitPlural: "itens",
        originalUnit: "mg",
        dose: null,
        isEstimate: false,
      },
    ],
    experiences: [
      {
        creationDate: intake.time,
        ingestions: [1, 2, 3].map((customUnitId) => ({
          ...intake,
          customUnitId,
        })),
      },
    ],
  };
  const { experiences } = await decodeBackup(JSON.stringify(file), "");
  const [known, missing, orphan] = experiences[0].records;
  assert.equal(known.originalAmount, "≈ 2 ± 0.5 itens");
  assert.equal(known.value, 6);
  assert(Math.abs(known.deviation - Math.sqrt(6.5)) < 1e-10);
  assert.equal(parseAmount(missing).value, undefined);
  assert.equal(parseAmount(orphan).value, undefined);
  assert.equal(totals([known, missing])[0].amount.value, undefined);
});
