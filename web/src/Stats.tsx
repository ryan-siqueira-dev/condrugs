import { useState } from "react";
import { CalendarDays, ChartColumn, ChevronLeft, Activity } from "lucide-react";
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
  display,
  tint,
  lookup,
  parseAmount,
  describe,
  fmt,
  routeLabel,
} from "./substances";
import type { Intake, Journal } from "./store";

const periods = ["14 d", "8 sem.", "26 sem.", "12 meses", "Anos"];
const length = [14, 8, 26, 12, 5];
function buckets(period: number, until: string) {
  const end = new Date(until + "T12:00");
  const month = period === 3,
    year = period === 4,
    week = period === 1 || period === 2;
  if (year) end.setMonth(0, 1);
  if (month) end.setDate(1);
  if (week) end.setDate(end.getDate() - ((end.getDay() + 6) % 7));
  return Array.from({ length: length[period] }, (_, i) => {
    const d = new Date(end),
      offset = i - length[period] + 1;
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
  const [period, choose] = useState(3),
    [mode, set] = useState(1),
    [until, change] = useState(local().slice(0, 10));
  const [calendar, open] = useState(false),
    [filter, select] = useState(""),
    [unit, setUnit] = useState(""),
    [detail, show] = useState("");
  const rows = buckets(period, until),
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
  const series = new Map<string, string>();
  function add(name: string, r: Intake, v: number) {
    const bucket = rows.findLast((row) => row.day <= r.time);
    if (!bucket || r.time.slice(0, 10) > until) return;
    if (!series.has(name)) series.set(name, "s" + series.size);
    const key = series.get(name)!;
    bucket.values[key] = (bucket.values[key] ?? 0) + v;
    rank.set(name, (rank.get(name) ?? 0) + v);
  }
  if (mode === 0) {
    for (const e of data.experiences) {
      const r = e.records.find(
        (r) => !r.consumer && (!active || canonical(r.substance) === active),
      );
      if (r) add(canonical(r.substance), r, 1);
    }
  } else if (mode === 1 || mode === 2) {
    for (const r of records) {
      const a = parseAmount(r);
      if (mode === 2 && (a.value == null || a.unit !== currentUnit)) continue;
      add(canonical(r.substance), r, mode === 2 ? a.value! : 1);
    }
  }
  const days = new Map<string, number[]>();
  if (mode === 3) {
    const startMs = Date.parse(start),
      endMs = Date.parse(until);
    for (const r of selected) {
      const name = canonical(r.substance);
      const t = lookup(name)?.tolerance;
      const half = t?.halfToleranceInHours ?? 0,
        zero = t?.zeroToleranceInHours ?? 0;
      const from = Date.parse(r.time.slice(0, 10)),
        duration = Math.max(half, zero);
      if (duration <= 24 || from > endMs || from + duration * 3600000 < startMs)
        continue;
      const levels =
        days.get(name) ??
        Array(Math.round((endMs - startMs) / 86400000) + 1).fill(0);
      for (
        let i = Math.max(0, (from - startMs) / 86400000);
        i < levels.length;
        i++
      ) {
        const hours = (i * 86400000 + startMs - from) / 3600000;
        if (hours >= duration) break;
        levels[i] = Math.max(levels[i], half > 24 && hours < half ? 1 : 0.5);
      }
      days.set(name, levels);
      rank.set(name, levels.filter((v) => v > 0).length);
    }
  }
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
          {periods.map((n, i) => (
            <button
              key={i}
              aria-pressed={i === period}
              onClick={() => choose(i)}
            >
              {n}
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
          <h2>Tolerância estimada</h2>
          {[...days].map(([name, values]) => (
            <div key={name} className="tolerance">
              <small>{display(name)}</small>
              <div>
                {values.map((v, i) => (
                  <i
                    key={i}
                    style={{ background: tint(data, name), opacity: v }}
                  />
                ))}
              </div>
            </div>
          ))}
          <p>
            Janelas do catálogo entre {date(start + "T12:00")} e{" "}
            {date(until + "T12:00")}. A faixa clara representa o período
            residual. Substâncias sem intervalos disponíveis não aparecem. A
            estimativa não mede tolerância individual.
          </p>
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
            {fmt(v)} {label}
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
          Cada experiência conta uma vez, pela primeira substância do filtro.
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
