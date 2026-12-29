import { Location, type Place } from "./Location";
import { Units } from "./Units";
import { convert } from "./units";

import { useState } from "react";
import { ChevronLeft, Plus, Check, Star, TriangleAlert } from "lucide-react";
import { DoseCard } from "./DoseCard";
import { Sheet, local, arrow, date } from "./shared";
import {
  canonical,
  describe,
  closest,
  display,
  entryAlerts,
  levels,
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
  const [notice, review] = useState<"risks" | "interactions">();
  const [step, go] = useState(record ? 2 : 0);
  const [name, choose] = useState(record ? canonical(record.substance) : "");
  const [query, search] = useState("");
  const [route, via] = useState(record ? routeKey(record.route) : "");
  const [place, setPlace] = useState<Place>({});
  const [unitId, pickUnit] = useState(""),
    [manage, setManage] = useState(false);
  const available = Object.entries(data.units ?? {}).filter(
    ([, u]) =>
      !u.isArchived &&
      canonical(u.substanceName) === name &&
      routeKey(u.administrationRoute) === route,
  );
  const custom = available.find(([id]) => id === unitId)?.[1];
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
  const shortcuts = new Map<string, Intake>();
  if (step === 0 && !query && !record) {
    for (const r of data.experiences
      .flatMap((e) => e.records)
      .filter((r) => !r.consumer && !r.originalAmount)
      .sort((a, b) => b.time.localeCompare(a.time))) {
      const key = JSON.stringify([r.substance, r.route, r.unit]);
      if (!shortcuts.has(key) && !data.profiles?.[r.substance]?.deleted)
        shortcuts.set(key, r);
      if (shortcuts.size === 8) break;
    }
  }
  const history =
    step === 2 && !custom && !person.trim()
      ? data.experiences
          .flatMap((e) => e.records)
          .filter(
            (r) =>
              !r.consumer &&
              !r.originalAmount &&
              r.id !== record?.id &&
              canonical(r.substance) === name &&
              routeKey(r.route) === route,
          )
          .sort((a, b) => b.time.localeCompare(a.time))
          .slice(0, 5)
      : [];
  const names = [
    ...new Set([
      ...data.favorites,
      ...recent,
      ...Object.values(data.units ?? {})
        .filter((u) => !u.isArchived)
        .map((u) => canonical(u.substanceName)),
      ...namesInCatalog(data),
    ]),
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
  if (custom)
    Object.assign(
      current,
      convert(
        custom,
        amount && valid(amount) ? parse(amount) : undefined,
        estimate,
        valid(deviation) ? parse(deviation) : undefined,
      ),
    );
  const records = [
    ...(owner?.records ?? []).filter((r) => r.id !== current.id),
    current,
  ];
  const alerts =
    step === 3 ? entryAlerts(current, owner, data.experiences) : [];
  function select(n: string, shortcut = false) {
    if (!shortcut && data.settings?.detailed && lookup(n))
      review(lookup(n)?.saferUse?.length ? "risks" : "interactions");
    if (n === name) {
      go(1);
      return;
    }
    pickUnit("");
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
    if (busy || badDose || !time || (end && end <= time)) return;
    saveBusy(true);
    try {
      const id = owner?.id ?? crypto.randomUUID();
      const item: Experience = {
        ...(owner ?? {
          ...place,
          title: title.trim(),
          favorite: false,
          notes: "",
        }),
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
          deleted: undefined,
          custom: !entry,
          unit: current.unit,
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
    ((current.value != null && !Number.isFinite(current.value)) ||
      (current.deviation != null && !Number.isFinite(current.deviation)) ||
      !valid(amount) ||
      !unit.trim() ||
      (estimate && deviation && !valid(deviation)));
  function back() {
    go(step - 1);
    fail("");
  }
  if (notice && entry)
    return (
      <Sheet
        key={notice}
        title={notice === "risks" ? "Redução de danos" : "Interações"}
        close={close}
      >
        <button
          onClick={() => {
            if (notice === "interactions" && entry.saferUse?.length)
              review("risks");
            else {
              review(undefined);
              go(0);
            }
          }}
        >
          <ChevronLeft /> Voltar
        </button>
        <h1>{display(name)}</h1>
        <p>Catálogo histórico · conteúdo em inglês</p>
        {notice === "risks" ? (
          entry.saferUse?.map((v, i) => (
            <section key={i} lang="en" className="info">
              {v}
            </section>
          ))
        ) : (
          <>
            {levels.map((k) =>
              entry.interactions?.[k]?.length ? (
                <section className="info" key={k}>
                  <b>{warnings[k]}</b>
                  <p>{entry.interactions[k].join(", ")}</p>
                </section>
              ) : null,
            )}
            <p>
              O catálogo é incompleto. A ausência de alerta não indica
              segurança.
            </p>
          </>
        )}
        <button
          className="primary"
          onClick={() =>
            review(notice === "risks" ? "interactions" : undefined)
          }
        >
          {notice === "risks" ? "Ver interações" : "Escolher via"}
        </button>
      </Sheet>
    );
  if (step === 2)
    return (
      <Sheet
        title="Dose"
        close={close}
        toolbar={
          <header className="dose-toolbar">
            <button type="button" aria-label="Voltar" onClick={back}>
              <ChevronLeft size={24} strokeWidth={2.5} />
            </button>
            <button type="button" onClick={close}>
              Cancelar
            </button>
            <button type="submit" form="entry-dose">
              Próximo
            </button>
          </header>
        }
      >
        <form
          id="entry-dose"
          onSubmit={(e) => {
            e.preventDefault();
            if (badDose)
              return fail("Confira o valor, a unidade e a estimativa.");
            fail("");
            go(3);
          }}
        >
          <h1>Dose</h1>
          <h3>
            {display(name)} · {routeLabel(route)}
          </h3>
          {available.length > 0 && (
            <section>
              <label>
                Medida
                <select
                  aria-label="Medida"
                  value={unitId}
                  onChange={(e) => {
                    const id = e.target.value;
                    pickUnit(id);
                    setAmount("");
                    setDeviation("");
                    estimateDose(false);
                    setUnit(data.units?.[id]?.unit ?? roa?.dose?.units ?? "");
                  }}
                >
                  <option value="">Direta</option>
                  {available.map(([id, u]) => (
                    <option key={id} value={id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
            </section>
          )}
          <DoseCard
            custom={!!custom}
            scale={custom ? undefined : roa?.dose}
            amount={amount}
            value={valid(amount) ? current.value : undefined}
            setAmount={setAmount}
            unit={unit}
            setUnit={setUnit}
            estimate={estimate}
            estimateDose={estimateDose}
            deviation={deviation}
            setDeviation={setDeviation}
          />
          {history.length > 0 && (
            <details className="dose-history">
              <summary className="row">Registros recentes</summary>
              <p>
                Histórico pessoal desta via. Os valores registrados não indicam
                uma dose segura.
              </p>
              {history.map((r) => {
                const previous = parseAmount(r);
                const canCopy =
                  name.toUpperCase() !== "MDMA" &&
                  previous.value != null &&
                  previous.value > 0 &&
                  !!previous.unit.trim() &&
                  (!unit.trim() || previous.unit === unit.trim());
                return (
                  <div className="row" key={r.id}>
                    <span className="grow">
                      {describe(previous)}
                      <small>{date(r.time)}</small>
                    </span>
                    {canCopy && (
                      <button
                        type="button"
                        onClick={() => {
                          setAmount(String(previous.value));
                          setUnit(previous.unit);
                          estimateDose(
                            !!previous.estimate || previous.deviation != null,
                          );
                          setDeviation(previous.deviation?.toString() ?? "");
                          fail("");
                        }}
                      >
                        Copiar quantidade
                      </button>
                    )}
                  </div>
                );
              })}
            </details>
          )}
          {custom && (
            <p>
              {custom.note} · {describe(parseAmount(current))}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              if (custom) {
                pickUnit("");
                setAmount("");
                setUnit(roa?.dose?.units ?? "");
                setDeviation("");
                estimateDose(false);
              }
              setManage(true);
            }}
          >
            Unidades personalizadas
          </button>
          {error && badDose && (
            <p role="alert" className="red">
              {error}
            </p>
          )}
          {record?.originalAmount && (
            <p>Quantidade original · {record.originalAmount}</p>
          )}
          {record?.amount && initial?.value == null && (
            <p>
              Registro anterior “{record.amount}”. Confira os dados antes de
              salvar.
            </p>
          )}
        </form>
        {manage && (
          <Units
            data={data}
            commit={commit}
            substance={name}
            route={route}
            close={() => setManage(false)}
          />
        )}
      </Sheet>
    );

  return (
    <Sheet title={record ? "Editar registro" : "Novo registro"} close={close}>
      <div className="steps">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i <= step ? "on" : ""} />
        ))}
      </div>
      {step > 0 && (
        <button onClick={back}>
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
          {shortcuts.size > 0 && (
            <details>
              <summary className="row">Registros recentes</summary>
              <section>
                {[...shortcuts].map(([key, r]) => (
                  <button
                    className="row"
                    key={key}
                    onClick={() => {
                      select(canonical(r.substance), true);
                      via(routeKey(r.route));
                      setAmount("");
                      setUnit(parseAmount(r).unit);
                      go(2);
                    }}
                  >
                    <span
                      className="strip"
                      style={{ background: tint(data, r.substance) }}
                    />
                    <span className="grow">
                      {display(r.substance)}
                      <small>
                        {routeLabel(r.route)} · {parseAmount(r).unit}
                      </small>
                    </span>
                    {arrow}
                  </button>
                ))}
              </section>
            </details>
          )}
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
            if (step === 1) go(2);
            else void save();
          }}
        >
          <h1>{display(name)}</h1>
          {step === 1 ? (
            <>
              {entry && (
                <details className="info">
                  <summary>Riscos e interações do catálogo</summary>
                  {entry.generalRisks && <p>{entry.generalRisks}</p>}
                  {levels.map((k) =>
                    entry.interactions?.[k]?.length ? (
                      <p key={k}>
                        <b>{warnings[k]}</b> ·{" "}
                        {entry.interactions[k].join(", ")}
                      </p>
                    ) : null,
                  )}
                  <p>A ausência de alerta não indica segurança.</p>
                </details>
              )}
              <h3>Via de administração</h3>
              <section>
                <label>
                  Via
                  <select
                    aria-label="Via"
                    value={route}
                    onChange={(e) => {
                      if (unitId) {
                        pickUnit("");
                        setAmount("");
                        setDeviation("");
                        estimateDose(false);
                        setUnit(
                          entry?.roas.find((r) => r.name === e.target.value)
                            ?.dose?.units ?? "",
                        );
                      }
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
              </section>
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
              {!owner && (
                <>
                  <h3>Localização opcional</h3>
                  <Location
                    place={place}
                    onChange={(p) => setPlace((prev) => ({ ...prev, ...p }))}
                  />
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
              {route === "oral" && (
                <section>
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
                </section>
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
              {alerts.length > 0 && (
                <h3>Nesta experiência e nas 48 horas anteriores</h3>
              )}
              {alerts.map((p) => (
                <p key={JSON.stringify([p.a, p.b])} className="red">
                  <TriangleAlert size={15} /> Interação no catálogo ·{" "}
                  {warnings[p.level]} · {display(p.a)} / {display(p.b)}
                </p>
              ))}
              {(alerts.length > 0 || records.length > 1) && (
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
