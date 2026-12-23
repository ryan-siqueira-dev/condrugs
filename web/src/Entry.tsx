import { useState } from "react";
import { ChevronLeft, Plus, Check, Star, TriangleAlert } from "lucide-react";
import { Sheet, local, arrow, date } from "./shared";
import {
  canonical,
  closest,
  display,
  interactions,
  lookup,
  parseAmount,
  routeKey,
  routeLabel,
  routes,
  tint,
  warnings,
  swatches,
} from "./substances";
import { matches, namesInCatalog, Durations } from "./pages";
import type { Experience, Intake, Journal } from "./store";

export type Props = {
  data: Journal;
  commit: (next: Journal) => Promise<boolean>;
};
export function Entry({
  data,
  commit,
  target,
  record,
  done,
  close,
}: Props & {
  target?: Experience;
  record?: Intake;
  done: (id: string) => void;
  close: () => void;
}) {
  const [step, go] = useState(record ? 1 : 0);
  const [name, choose] = useState(record ? canonical(record.substance) : "");
  const [query, search] = useState("");
  const [route, via] = useState(record ? routeKey(record.route) : "");
  const initial = record && parseAmount(record);
  const [amount, setAmount] = useState(initial?.value?.toString() ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "");
  const [estimate, estimateDose] = useState(!!initial?.estimate);
  const [deviation, setDeviation] = useState(
    initial?.deviation?.toString() ?? "",
  );
  const [color, setColor] = useState(tint(data, name));
  const [person, setPerson] = useState(record?.consumer ?? "");
  const [time, when] = useState(record?.time.slice(0, 16) ?? local());
  const [end, until] = useState(record?.endTime?.slice(0, 16) ?? "");
  const [delay, shift] = useState(record?.delay ?? 0);
  const [notes, note] = useState(record?.notes ?? "");
  const [destination, assign] = useState<string>();
  const [title, setTitle] = useState("");
  const [busy, saveBusy] = useState(false);
  const [error, fail] = useState("");
  const candidate =
    destination === undefined
      ? closest(data.experiences, time)
      : data.experiences.find((e) => e.id === destination);
  const owner = target ?? candidate;
  const entry = lookup(name),
    roa = entry?.roas.find((r) => r.name === route);
  const choices = [
    ...new Set([
      ...(entry?.roas.map((r) => r.name) ?? []),
      ...Object.keys(routes),
      ...(route ? [route] : []),
    ]),
  ];
  const recent = data.experiences
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 15)
    .flatMap((e) => e.records.map((r) => canonical(r.substance)));
  const names = [
    ...new Set([...data.favorites, ...recent, ...namesInCatalog(data)]),
  ].filter((n) => matches(n, query));
  const parse = (v: string) => Number(v.trim().replace(",", "."));
  const valid = (v: string) =>
    /^\d+(?:[.,]\d+)?$/.test(v.trim()) && Number.isFinite(parse(v));
  const current: Intake = {
    id: record?.id ?? "new",
    substance: name,
    time: record?.time.slice(0, 16) === time ? record.time : time,
    route,
    originalAmount:
      record &&
      name === canonical(record.substance) &&
      amount === (initial?.value?.toString() ?? "") &&
      unit === initial?.unit &&
      estimate === initial?.estimate &&
      deviation === (initial?.deviation?.toString() ?? "")
        ? record.originalAmount
        : undefined,
    amount: amount
      ? amount + " " + unit.trim()
      : initial?.value == null && record && name === canonical(record.substance)
        ? record.amount
        : "",
    unit: unit.trim(),
    value: amount ? parse(amount) : undefined,
    estimate: estimate && !!amount,
    deviation: estimate && deviation && amount ? parse(deviation) : undefined,
    notes,
    delay: route === "oral" ? delay : 0,
    endTime:
      end && end === record?.endTime?.slice(0, 16)
        ? record.endTime
        : end || undefined,
    consumer: person.trim() || undefined,
  };
  const records = [
    ...(owner?.records ?? []).filter((r) => r.id !== current.id),
    current,
  ];
  const alerts = interactions(records).filter(
    (p) => p.a === name || p.b === name,
  );
  function select(n: string) {
    if (n === name) {
      go(1);
      return;
    }
    setAmount("");
    estimateDose(false);
    setDeviation("");
    shift(0);
    choose(n);
    setColor(tint(data, n));
    const first = lookup(n)?.roas.length === 1 ? lookup(n)!.roas[0].name : "";
    via(first);
    setUnit(
      data.profiles?.[n]?.unit ||
        lookup(n)?.roas.find((r) => r.name === first)?.dose?.units ||
        "",
    );
    go(1);
  }
  async function save() {
    if (busy || !time || (end && end <= time)) return;
    saveBusy(true);
    try {
      const id = owner?.id ?? crypto.randomUUID();
      const item: Experience = {
        ...(owner ?? { title: title.trim(), favorite: false, notes: "" }),
        id,
        updatedAt: new Date().toISOString(),
        records: records
          .map((r) =>
            r === current ? { ...r, id: record?.id ?? crypto.randomUUID() } : r,
          )
          .sort((a, b) => a.time.localeCompare(b.time)),
      };
      const profiles = {
        ...data.profiles,
        [name]: {
          ...data.profiles?.[name],
          color,
          custom: !entry,
          unit: unit.trim(),
        },
      };
      if (
        await commit({
          ...data,
          profiles,
          experiences: [item, ...data.experiences.filter((e) => e.id !== id)],
        })
      )
        done(id);
    } finally {
      saveBusy(false);
    }
  }
  const badDose =
    amount &&
    (!valid(amount) ||
      !unit.trim() ||
      (estimate && deviation && !valid(deviation)));
  return (
    <Sheet title={record ? "Editar registro" : "Novo registro"} close={close}>
      <div className="steps">
        {[0, 1, 2].map((i) => (
          <span key={i} className={i <= step ? "on" : ""} />
        ))}
      </div>
      {step > 0 && (
        <button
          onClick={() => {
            go(step - 1);
            fail("");
          }}
        >
          <ChevronLeft size={17} /> Voltar
        </button>
      )}
      {step === 0 ? (
        <>
          <h1>Substância</h1>
          <label className="search">
            <input
              type="search"
              placeholder="Nome ou sinônimo"
              aria-label="Nome"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {query.trim() && !lookup(query) && !names.includes(query.trim()) && (
            <button className="row link" onClick={() => select(query.trim())}>
              <Plus />
              Criar “{query.trim()}”
            </button>
          )}
          <section>
            {names.map((n) => (
              <button className="row" key={n} onClick={() => select(n)}>
                <span className="strip" style={{ background: tint(data, n) }} />
                <b className="grow">{display(n)}</b>
                {data.favorites.includes(n) && <Star size={16} />}
                {arrow}
              </button>
            ))}
          </section>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 1) {
              if (badDose)
                return fail("Confira o valor, a unidade e a estimativa.");
              go(2);
              fail("");
            } else void save();
          }}
        >
          <h1>{display(name)}</h1>
          {step === 1 ? (
            <>
              <h3>Via e quantidade</h3>
              <section>
                <label>
                  Via
                  <select
                    aria-label="Via"
                    value={route}
                    onChange={(e) => {
                      via(e.target.value);
                      if (!amount)
                        setUnit(
                          entry?.roas.find((r) => r.name === e.target.value)
                            ?.dose?.units ?? unit,
                        );
                    }}
                  >
                    <option value="">Desconhecida</option>
                    {choices.map((k) => (
                      <option key={k} value={k}>
                        {routeLabel(k)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Quantidade
                  <input
                    aria-label="Quantidade"
                    inputMode="decimal"
                    placeholder="Desconhecida"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Unidade
                  <input
                    aria-label="Unidade"
                    list="units"
                    placeholder="Ex. porção"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </label>
                <datalist id="units">
                  {["mg", "g", "µg", "mL", "porção", "unidade"].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </datalist>
                {amount && (
                  <label>
                    Quantidade estimada
                    <input
                      type="checkbox"
                      checked={estimate}
                      onChange={(e) => estimateDose(e.target.checked)}
                    />
                  </label>
                )}
                {estimate && amount && (
                  <label>
                    Margem ±
                    <input
                      inputMode="decimal"
                      value={deviation}
                      onChange={(e) => setDeviation(e.target.value)}
                    />
                  </label>
                )}
                {route === "oral" && (
                  <label>
                    Estômago
                    <select
                      value={delay}
                      onChange={(e) => shift(+e.target.value)}
                    >
                      {[
                        "Vazio",
                        "Pouco cheio",
                        "Meio cheio",
                        "Cheio",
                        "Muito cheio",
                      ].map((v, i) => (
                        <option key={v} value={[0, 0.75, 1.5, 3, 4][i]}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </section>
              {record?.originalAmount && (
                <p>Quantidade original · {record.originalAmount}</p>
              )}
              {record?.amount && initial?.value == null && (
                <p>
                  Registro anterior “{record.amount}”. Confira os dados antes de
                  salvar.
                </p>
              )}
              <h3>Tempo de efeito estimado</h3>
              <section className="info">
                <Durations duration={roa?.duration} />
              </section>
              <h3>Cor</h3>
              <section className="palette">
                {swatches.map((c, i) => (
                  <button
                    type="button"
                    key={c}
                    aria-label={"Cor " + (i + 1)}
                    style={{ background: c }}
                    onClick={() => setColor(c)}
                  >
                    {color === c && <Check />}
                  </button>
                ))}
              </section>
              {error && (
                <p role="alert" className="red">
                  {error}
                </p>
              )}
              <button className="primary" type="submit">
                Continuar
              </button>
            </>
          ) : (
            <>
              <h3>Quando</h3>
              <section>
                <label>
                  Início
                  <input
                    type="datetime-local"
                    required
                    value={time}
                    onChange={(e) => when(e.target.value)}
                  />
                </label>
                <label>
                  Fim
                  <input
                    type="datetime-local"
                    aria-label="Fim opcional"
                    value={end}
                    onChange={(e) => until(e.target.value)}
                  />
                </label>
              </section>
              {!!end && end <= time && (
                <p className="red">O fim deve ser posterior ao início.</p>
              )}
              {!target && (
                <>
                  <h3>Experiência</h3>
                  <section>
                    <label>
                      Adicionar a
                      <select
                        aria-label="Experiência"
                        value={owner?.id ?? ""}
                        onChange={(e) => assign(e.target.value)}
                      >
                        <option value="">Nova experiência</option>
                        {data.experiences.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.title || date(e.records[0].time)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {!owner && (
                      <label>
                        Título
                        <input
                          placeholder="Usar a data"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </label>
                    )}
                  </section>
                  {owner && destination === undefined && (
                    <p>
                      Selecionada pelo horário. Para separar os registros,
                      escolha Nova experiência.
                    </p>
                  )}
                </>
              )}
              {(data.settings?.detailed || !!person) && (
                <section>
                  <label>
                    Participante
                    <input
                      placeholder="Eu"
                      value={person}
                      onChange={(e) => setPerson(e.target.value)}
                    />
                  </label>
                </section>
              )}
              <h3>Nota do registro</h3>
              <section>
                <textarea
                  placeholder="Observações"
                  rows={3}
                  value={notes}
                  onChange={(e) => note(e.target.value)}
                />
              </section>
              {alerts.map((p) => (
                <p key={p.a + p.b} className="red">
                  <TriangleAlert size={15} /> Interação no catálogo ·{" "}
                  {warnings[p.level]} · {display(p.a)} / {display(p.b)}
                </p>
              ))}
              {records.length > 1 && (
                <p>
                  O catálogo é incompleto. A ausência de alerta não indica
                  segurança.
                </p>
              )}
              <button
                className="primary"
                disabled={busy || (!!end && end <= time)}
                type="submit"
              >
                Salvar registro
              </button>
              {record && target && target.records.length > 1 && (
                <button
                  type="button"
                  className="red"
                  onClick={async () => {
                    if (
                      confirm("Excluir este registro?") &&
                      (await commit({
                        ...data,
                        experiences: data.experiences.map((e) =>
                          e.id === target.id
                            ? {
                                ...e,
                                updatedAt: new Date().toISOString(),
                                records: e.records.filter(
                                  (r) => r.id !== record.id,
                                ),
                              }
                            : e,
                        ),
                      }))
                    )
                      done(target.id);
                  }}
                >
                  Excluir registro
                </button>
              )}
            </>
          )}
        </form>
      )}
    </Sheet>
  );
}
