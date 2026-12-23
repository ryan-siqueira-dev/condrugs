import { useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { color, Dots, local, latest } from "./shared";
import type { Journal } from "./store";
export default function Stats({ data }: { data: Journal }) {
  const [period, set] = useState(12);
  const now = new Date();
  const months = Array.from({ length: period }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - period + 1 + i, 1);
    const key = local(d).slice(0, 7);
    return {
      key,
      label: d.toLocaleDateString("pt-BR", { month: "short" }).slice(0, 3),
      total: data.experiences.filter((e) => latest(e).startsWith(key)).length,
    };
  });
  const records = data.experiences
    .flatMap((e) => e.records)
    .filter((r) => months.some((m) => r.time.startsWith(m.key)));
  const counts = new Map<string, number>();
  for (const r of records)
    counts.set(r.substance, (counts.get(r.substance) ?? 0) + 1);
  const total = months.reduce((a, m) => a + m.total, 0);
  const ranking = Array.from(counts).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <h1>Estatísticas</h1>
      <div className="segmented">
        {[3, 6, 12].map((n) => (
          <button key={n} aria-pressed={period === n} onClick={() => set(n)}>
            {n} meses
          </button>
        ))}
      </div>
      {!data.experiences.length ? (
        <div className="empty">
          <ChartNoAxesColumn size={50} />
          <h2>Sem experiências</h2>
          <p>Seus gráficos aparecerão após o primeiro registro.</p>
        </div>
      ) : (
        <>
          <section className="info">
            <small>Experiências nos últimos {period} meses</small>
            <h2>
              {total} {total === 1 ? "experiência" : "experiências"}
            </h2>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={months}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  tick={{ fontSize: 11 }}
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  width={24}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={{ background: "var(--panel)" }} />
                <Bar
                  isAnimationActive={false}
                  name="Experiências"
                  dataKey="total"
                  fill="var(--blue)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </section>
          <h2>Frequência por substância</h2>
          <section>
            {ranking.map(([name, n]) => (
              <div key={name} className="row">
                <Dots list={[name]} />
                <div className="grow">
                  {name}
                  <div
                    className="bar"
                    style={{
                      width: (n / records.length) * 100 + "%",
                      background: color(name),
                    }}
                  />
                </div>
                <b>{n}</b>
                <small>{Math.round((n / records.length) * 100)}%</small>
              </div>
            ))}
          </section>
          <p>
            {records.length} {records.length === 1 ? "registro" : "registros"}{" "}
            no período. Cada experiência conta no mês do último registro.
          </p>
        </>
      )}
    </>
  );
}
