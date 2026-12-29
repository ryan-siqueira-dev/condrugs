import { useState } from "react";
import { display, tint, lookup, catalog } from "./substances";
import type { Journal, Intake } from "./store";
import { date, Sheet } from "./shared";
import { windows, type Sample } from "./intervals";
const day = 86400000;
export function Bands({
  data,
  start,
  until,
  result,
}: {
  data: Journal;
  start: string;
  until: string;
  result: ReturnType<typeof windows>;
}) {
  const [show, open] = useState(false);
  return (
    <>
      <h2>Tolerância estimada</h2>
      {[...result.bands].map(([name, values]) => (
        <div key={name} className="tolerance">
          <small>{display(name)}</small>
          <div style={{ position: "relative", height: 20 }}>
            {values.map((v, i) => (
              <i
                key={i}
                style={{
                  position: "absolute",
                  left:
                    ((v.start - result.left) * 100) /
                      (result.right - result.left) +
                    "%",
                  width:
                    ((v.end - v.start) * 100) / (result.right - result.left) +
                    "%",
                  background: tint(data, name),
                  opacity: v.opacity,
                }}
              />
            ))}
          </div>
        </div>
      ))}
      <p>
        {date(start + "T12:00")} – {date(until + "T12:00")}
      </p>
      {!!result.missing.size && (
        <p>
          Sem intervalo disponível ·{" "}
          {[...result.missing].map(display).join(", ")}
        </p>
      )}
      <p>
        A faixa clara indica o período residual do catálogo. O gráfico não mede
        a tolerância individual.
      </p>
      <button onClick={() => open(true)}>Como ler o gráfico</button>
      {show && (
        <Sheet title="Limites do gráfico" close={() => open(false)}>
          <p>
            Cada barra parte da meia-noite local do dia registrado. O gráfico
            usa intervalos históricos maiores que 24 horas e conserva a faixa
            mais escura nas sobreposições. Não considera quantidade ou
            tolerância cruzada e não determina um momento seguro para repetir
            uma dose.
          </p>
          {[...result.days.keys()].map((n) => {
            const t = lookup(n)?.tolerance;
            return (
              <section className="info" key={n}>
                <b>{display(n)}</b>
                {[t?.full, t?.half, t?.zero].map(
                  (v, i) => v && <p key={i}>{v}</p>,
                )}
              </section>
            );
          })}
        </Sheet>
      )}
    </>
  );
}
export function ExperienceBands({
  data,
  records,
}: {
  data: Journal;
  records: Intake[];
}) {
  const own = records.filter((r) => !r.consumer);
  if (!own.length) return null;
  const start = own[0].time.slice(0, 10);
  const until = new Date(Date.parse(start) + 29 * day)
    .toISOString()
    .slice(0, 10);
  const result = windows(own, start, until);
  return result.days.size ? (
    <Bands data={data} start={start} until={until} result={result} />
  ) : null;
}
export function Temporary({
  add,
  until,
  start,
}: {
  add: (r: Sample) => void;
  until: string;
  start: string;
}) {
  const [show, open] = useState(false),
    [name, set] = useState(""),
    [time, when] = useState(until);
  return (
    <>
      <button
        onClick={() => {
          when(until);
          open(true);
        }}
      >
        ＋ Registro temporário
      </button>
      {show && (
        <Sheet title="Registro temporário" close={() => open(false)}>
          <p>
            Aparece apenas neste gráfico até sair das estatísticas. Não altera o
            diário.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              add({ substance: name, time });
              open(false);
            }}
          >
            <section>
              <label>
                Substância
                <select
                  aria-label="Substância"
                  required
                  value={name}
                  onChange={(e) => set(e.target.value)}
                >
                  <option value="">Escolher</option>
                  {catalog.map((s) => (
                    <option key={s.name} value={s.name}>
                      {display(s.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Dia
                <input
                  required
                  type="date"
                  min={start}
                  max={until}
                  value={time}
                  onChange={(e) => when(e.target.value)}
                />
              </label>
            </section>
            <button className="primary">Adicionar ao gráfico</button>
          </form>
        </Sheet>
      )}
    </>
  );
}
