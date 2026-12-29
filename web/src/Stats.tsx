import { Bands, Temporary } from "./Tolerance";
import { windows, type Sample } from "./intervals";
import { useState } from "react";
import { CalendarDays, ChartColumn, Activity } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { local, arrow, date, Sheet } from "./shared";
import {
  canonical,
  experienceShares,
  display,
  tint,
  parseAmount,
  describe,
  fmt,
  routeLabel,
} from "./substances";
import type { Intake, Journal } from "./store";

const periods = [
  "14 d",
  "8 sem.",
  "26 sem.",
  "12 meses",
  "Anos",
  "30 d",
  "90 d",
];
const length = [14, 8, 26, 12, 5, 30, 90];
function buckets(period: number, until: string, years: number) {
  const end = new Date(until + "T12:00");
  const month = period === 3,
    year = period === 4,
    week = period === 1 || period === 2;
  if (year) end.setMonth(0, 1);
  if (month) end.setDate(1);
  if (week) end.setDate(end.getDate() - ((end.getDay() + 6) % 7));
  const count = year ? years : length[period];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(end),
      offset = i - count + 1;
    if (year) d.setFullYear(d.getFullYear() + offset);
    else if (month) d.setMonth(d.getMonth() + offset);
    else d.setDate(d.getDate() + offset * (week ? 7 : 1));
    const label = year
      ? String(d.getFullYear())
      : month
        ? d.toLocaleDateString("pt-BR", { month: "short" })
        : local(d).slice(5, 10).split("-").reverse().join("/");
    return {
      day: local(d).slice(0, 10),
      label,
      values: {} as Record<string, number>,
    };
  });
}
export default function Stats({ data }: { data: Journal }) {
  const [temp, preview] = useState<Sample[]>([]);
  const [period, choose] = useState(3),
    [mode, set] = useState(1),
    [until, change] = useState(local().slice(0, 10));
  const [calendar, open] = useState(false),
    [filter, select] = useState(""),
    [unit, setUnit] = useState(""),
    [detail, show] = useState("");
  const endYear = Number(until.slice(0, 4));
  const firstYear = data.experiences.reduce(
    (y, e) => Math.min(y, Number(e.records[0].time.slice(0, 4))),
    endYear,
  );
  const rows = buckets(
      period,
      until,
      mode === 3 ? 5 : Math.max(5, endYear - firstYear + 1),
    ),
    start = rows[0].day;
  const all = data.experiences.flatMap((e) =>
    e.records.filter((r) => !r.consumer),
  );
  const names = [...new Set(all.map((r) => canonical(r.substance)))].sort();
  const active = names.includes(filter) ? filter : "";
  const selected = all.filter(
    (r) => !active || canonical(r.substance) === active,
  );
  const records = selected.filter(
    (r) => r.time >= start && r.time.slice(0, 10) <= until,
  );
  const units = [
    ...new Set(records.map((r) => parseAmount(r).unit).filter(Boolean)),
  ];
  const currentUnit = units.includes(unit) ? unit : units[0];
  const rank = new Map<string, number>();
  const label = ["experiências", "administrações", currentUnit ?? "", "dias"][
    mode
  ];
  const countLabel = (v: number) =>
    v === 1
      ? ["experiência", "administração", currentUnit ?? "", "dia"][mode]
      : label;
  const series = new Map<string, string>();
  let total = 0;
  function add(name: string, r: Intake, v: number) {
    const bucket = rows.findLast((row) => row.day <= r.time);
    if (!bucket || r.time.slice(0, 10) > until) return;
    if (!series.has(name)) series.set(name, "s" + series.size);
    const key = series.get(name)!;
    bucket.values[key] = (bucket.values[key] ?? 0) + v;
    total += v;
    rank.set(name, (rank.get(name) ?? 0) + (mode === 0 ? 1 : v));
  }
  if (mode === 0) {
    for (const e of data.experiences) {
      for (const { name, weight } of experienceShares(e.records, active))
        add(name, e.records[0], weight);
    }
  } else if (mode === 1 || mode === 2) {
    for (const r of records) {
      const a = parseAmount(r);
      if (mode === 2 && (a.value == null || a.unit !== currentUnit)) continue;
      add(canonical(r.substance), r, mode === 2 ? a.value! : 1);
    }
  }
  const result = windows(
    mode === 3
      ? [...selected, ...temp.filter((r) => !active || r.substance === active)]
      : [],
    start,
    until,
  );
  for (const [name, levels] of result.days) rank.set(name, levels);
  const ranking = [...rank].sort((a, b) => b[1] - a[1]);
  const history = records
    .filter((r) => canonical(r.substance) === detail)
    .sort((a, b) => b.time.localeCompare(a.time));
  return (
    <div className="stats">
      <div className="tools">
        <h2>Minhas estatísticas</h2>
        <button
          className="round"
          aria-label="Tolerância"
          aria-pressed={mode === 3}
          onClick={() => set(mode === 3 ? 1 : 3)}
        >
          <Activity size={20} />
        </button>
      </div>
      <div className="segmented">
        {["Experiência", "Administração", "Dosagem"].map((v, i) => (
          <button aria-pressed={mode === i} key={v} onClick={() => set(i)}>
            {v}
          </button>
        ))}
      </div>
      <div className="tools">
        <div className="segmented">
          {[0, 5, 1, 2, 6, 3, 4].map((i) => (
            <button
              key={i}
              aria-pressed={i === period}
              onClick={() => choose(i)}
            >
              {periods[i]}
            </button>
          ))}
        </div>
        <button aria-label="Data final" onClick={() => open(!calendar)}>
          <CalendarDays size={18} />
        </button>
      </div>
      {calendar && (
        <label>
          Mostrar até
          <input
            type="date"
            value={until}
            onChange={(e) => {
              if (e.target.value) change(e.target.value);
            }}
          />
        </label>
      )}
      {mode === 2 && (
        <label>
          Unidade
          <select
            value={currentUnit ?? ""}
            onChange={(e) => setUnit(e.target.value)}
          >
            {units.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {mode === 3 ? (
        <>
          <Bands data={data} start={start} until={until} result={result} />
          <Temporary
            start={start}
            until={until}
            add={(r) => {
              select("");
              preview([...temp, r]);
            }}
          />
          {temp.map((r, i) => (
            <button
              key={i}
              onClick={() => preview(temp.filter((_, j) => j !== i))}
            >
              {display(r.substance)} · {date(r.time + "T12:00")} ×
            </button>
          ))}
        </>
      ) : (
        <div className="stats-plot">
          <ResponsiveContainer width="100%" height={242}>
            <BarChart
              data={rows}
              margin={{ left: 2, top: 14, right: 0, bottom: 2 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="2 2" />
              <XAxis
                dataKey="label"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                minTickGap={5}
              />
              <YAxis
                orientation="right"
                width={33}
                fontSize={11}
                axisLine={false}
                tickLine={false}
                allowDecimals={mode === 2}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--panel)",
                  borderRadius: 12,
                  border: "none",
                }}
              />
              {[...series].map(([name, key]) => (
                <Bar
                  isAnimationActive={false}
                  key={name}
                  name={display(name)}
                  dataKey={"values." + key}
                  fill={tint(data, name)}
                  stackId="total"
                  maxBarSize={42}
                  onClick={() => show(name)}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {mode !== 3 && ranking.length > 0 && (
        <section className="info">
          <small>Total no período</small>
          <b>
            {fmt(mode === 0 ? Math.round(total) : total)}{" "}
            {countLabel(mode === 0 ? Math.round(total) : total)}
          </b>
          {(mode === 0 || mode === 1) && (
            <>
              <h3>Mais registradas</h3>
              {ranking.slice(0, 3).map(([n, v]) => (
                <button className="leader" key={n} onClick={() => show(n)}>
                  <span>
                    {display(n)} · {v}
                  </span>
                  <i
                    style={{
                      width: (100 * v) / ranking[0][1] + "%",
                      background: tint(data, n),
                    }}
                  />
                </button>
              ))}
            </>
          )}
        </section>
      )}
      <div className="tools">
        <small>
          {mode === 3
            ? "Dias no intervalo"
            : mode === 2
              ? "Total registrado"
              : mode === 1
                ? "Administrações"
                : "Experiências"}{" "}
          desde{" "}
          {new Date(start + "T12:00").toLocaleDateString("pt-BR", {
            month: "short",
            year: "numeric",
          })}
        </small>
        <select
          value={active}
          aria-label="Filtrar substância"
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Todas</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {display(n)}
            </option>
          ))}
        </select>
      </div>
      {ranking.map(([name, v]) => (
        <button
          key={name}
          className="rank"
          style={{
            background:
              "color-mix(in srgb, " + tint(data, name) + " 14%,var(--panel))",
          }}
          onClick={() => show(name)}
        >
          <span className="strip" style={{ background: tint(data, name) }} />
          <b className="grow">{display(name)}</b>
          <span>
            {fmt(v)} {countLabel(v)}
          </span>
          {arrow}
        </button>
      ))}
      {!ranking.length && (
        <div className="empty">
          <ChartColumn />
          <p>Sem dados para este período.</p>
        </div>
      )}
      {mode === 0 && (
        <p>
          Cada experiência conta uma vez. A barra divide seu peso entre as
          substâncias distintas. A lista conta uma ocorrência para cada uma
          delas.
        </p>
      )}
      {mode === 2 && (
        <p>
          Inclui quantidades estimadas. Registros desconhecidos ou com outra
          unidade ficam de fora.
        </p>
      )}
      {detail && (
        <Sheet title={display(detail)} close={() => show("")}>
          <button
            onClick={() => {
              select(detail);
              show("");
            }}
          >
            Filtrar por esta substância
          </button>
          <button
            onClick={() => {
              select(detail);
              set(2);
              show("");
            }}
          >
            Ver gráfico de dosagem
          </button>
          <section>
            {history.map((r, i) => (
              <div className="row" key={i}>
                <div className="grow">
                  {date(r.time)}
                  <small>
                    {r.time.slice(11, 16)} · {routeLabel(r.route)}
                  </small>
                </div>
                {describe(parseAmount(r))}
              </div>
            ))}
          </section>
          {!history.length && <p>Sem registros neste intervalo.</p>}
        </Sheet>
      )}
    </div>
  );
}
