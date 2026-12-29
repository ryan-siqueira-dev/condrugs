import { useState, useMemo, useEffect } from "react";
import { Maximize2, Info } from "lucide-react";
import { curves, heightAt, intervalRows, span, type Point } from "./curves";
import type { Journal, Experience } from "./store";
import {
  canonical,
  routeKey,
  display,
  tint,
  routeLabel,
  info,
  phases,
} from "./substances";
import { Sheet } from "./shared";
import { Durations } from "./pages";
export function useMinute() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const refresh = () => set(Date.now());
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return now;
}
const time = (n: number) =>
  new Date(n).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
type Props = { item: Experience; data: Journal };
const group = (r: Experience["records"][number]) =>
  JSON.stringify([canonical(r.substance), routeKey(r.route)]);
function phaseAt(
  m: ReturnType<typeof curves>[number]["markers"][number],
  cursor: number,
) {
  if (cursor < m.start || cursor >= m.points.at(-1)![0]) return;
  if (!m.full || m.end > m.start) return "Fase incerta";
  const i = m.points.findIndex(([x]) => x > cursor);
  return [undefined, phases.onset, phases.comeup, phases.peak, phases.offset][
    i
  ];
}
function Graph({
  item,
  data,
  zoom = 1,
  large = false,
}: Props & { zoom?: number; large?: boolean }) {
  const [cursor, select] = useState<number>();
  const now = useMinute();
  const lines = useMemo(
    () => curves(item.records, data.settings?.individual),
    [item.records, data.settings?.individual],
  );
  const events = (item.events ?? []).filter(
    (n) => n.time && n.visible !== false,
  );
  const markers = lines.flatMap((l) => l.markers);
  const intervals = intervalRows(markers);
  const rowCount = intervals.reduce((n, m) => Math.max(n, m.row + 1), 0);
  const ticks = [
    ...markers.flatMap((m) => [m.start, m.end, m.points.at(-1)![0]]),
    ...events.map((n) => Date.parse(n.time)),
  ];
  const min = Math.min(...ticks),
    max = Math.max(...ticks, min + 60000);
  const width = 340 * zoom,
    plotHeight = large ? 256 : 150,
    h = plotHeight + rowCount * 12;
  const x = (t: number) => 8 + ((t - min) / (max - min)) * (width - 16);
  const y = (v: number) => plotHeight - 6 - v * (plotHeight - 16);
  const step =
    [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 2880, 10080]
      .map((m) => m * 60000)
      .find((m) => (max - min) / m <= 8 * zoom) ?? Math.ceil((max - min) / 7);
  const labels: number[] = [];
  const offset = new Date(min).getTimezoneOffset() * 60000;
  for (
    let t = Math.ceil((min - offset) / step) * step + offset;
    t <= max;
    t += step
  )
    labels.push(t);
  const axis = (
    <div className="scale">
      {labels.map((t) => (
        <span
          key={t}
          style={{
            left: Math.min(96, Math.max(4, (x(t) / width) * 100)) + "%",
          }}
        >
          {step >= 86400000
            ? new Date(t).toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
              })
            : step >= 3600000
              ? time(t).slice(0, 2)
              : time(t)}
        </span>
      ))}
    </div>
  );
  const tops = lines.map((l) => Math.max(0.001, ...l.points.map((p) => p[1])));
  const groups = lines.map((l) => group(l.record));
  const selected =
    cursor == null
      ? []
      : markers
          .map((m) => ({
            record: m.record,
            start: m.start,
            phase: phaseAt(m, cursor),
          }))
          .filter((v) => v.phase);
  function inspect(svg: SVGSVGElement, clientX: number) {
    const box = svg.getBoundingClientRect();
    const fraction =
      (((clientX - box.left) / box.width) * width - 8) / (width - 16);
    select(min + Math.max(0, Math.min(1, fraction)) * (max - min));
  }
  const pin = (t: number, dashed = false) => (
    <line
      x1={x(t)}
      x2={x(t)}
      y1="2"
      y2={h - 4}
      stroke="currentColor"
      strokeDasharray={dashed ? "3 3" : undefined}
      strokeWidth={dashed ? 1 : 2}
    />
  );
  return (
    <>
      <div className="graph-scroll">
        <div className="plot" style={{ width: zoom * 100 + "%" }}>
          {axis}
          <svg
            viewBox={"0 0 " + width + " " + h}
            role="img"
            style={{ touchAction: zoom > 1 ? "pan-x pan-y" : "pan-y" }}
            onPointerCancel={() => select(undefined)}
            aria-label="Curvas de efeito estimado"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              inspect(e.currentTarget, e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                inspect(e.currentTarget, e.clientX);
            }}
          >
            {lines.map((l, i) => {
              const c = tint(data, l.record.substance);
              const top = Math.max(
                ...tops.filter(
                  (_, j) =>
                    !data.settings?.independent || groups[i] === groups[j],
                ),
              );
              const coords = ([t, v]: Point) => x(t) + "," + y(v / top);
              const draw = (p: Point[]) => p.map(coords).join(" ");
              const split = l.dashedFrom ?? Infinity;
              return (
                <g
                  key={l.record.id}
                  stroke={c}
                  fill={c}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                >
                  <title>
                    {display(l.record.substance)} · {routeLabel(l.record.route)}
                  </title>
                  {l.points.length > 1 && (
                    <>
                      <polygon
                        points={
                          draw(l.points) +
                          " " +
                          coords([l.points.at(-1)![0], 0])
                        }
                        opacity=".17"
                        stroke="none"
                      />
                      <polyline
                        points={draw(l.points.filter(([t]) => t <= split))}
                        strokeWidth="4.5"
                        fill="none"
                      />
                      {l.dashedFrom != null && (
                        <polyline
                          points={draw(l.points.filter(([t]) => t >= split))}
                          strokeWidth="3"
                          strokeDasharray="4 6"
                          fill="none"
                        />
                      )}
                    </>
                  )}
                  {l.markers
                    .filter((m) => m.end === m.start)
                    .map((m) => (
                      <circle
                        key={m.record.id}
                        cx={x(m.start)}
                        cy={y(heightAt(l.points, m.start) / top)}
                        r="5"
                      />
                    ))}
                </g>
              );
            })}
            {intervals.map(({ record, start, end, row }) => {
              const baseline = plotHeight + row * 12 + 5;
              return (
                <g key={record.id} stroke={tint(data, record.substance)}>
                  <title>
                    {display(record.substance)} · {time(start)} – {time(end)}
                  </title>
                  <line
                    x1={x(start)}
                    x2={x(end)}
                    y1={baseline}
                    y2={baseline}
                    strokeWidth="5"
                  />
                  {[start, end].map((t) => (
                    <line
                      key={t}
                      x1={x(t)}
                      x2={x(t)}
                      y1={baseline - 5}
                      y2={baseline + 5}
                      strokeWidth="2"
                    />
                  ))}
                </g>
              );
            })}
            {events.map((e) => (
              <g key={e.id} color={e.color}>
                <title>{e.text}</title>
                {pin(Date.parse(e.time), true)}
                <text
                  x={x(Date.parse(e.time))}
                  y="10"
                  fill="currentColor"
                  fontSize="10"
                  textAnchor="middle"
                >
                  {e.kind === "rating" ? e.text : "●"}
                </text>
              </g>
            ))}
            {now > min + 120000 && now < max && pin(now)}
            {cursor != null && pin(cursor)}
          </svg>
          {axis}
          {cursor != null && (
            <button
              className="cursor"
              onClick={() => select(undefined)}
              style={{
                left:
                  Math.min(83, Math.max(17, (x(cursor) / width) * 100)) + "%",
              }}
            >
              {new Date(cursor).toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
              })}{" "}
              {time(cursor)} ×
            </button>
          )}
        </div>
      </div>
      {cursor != null && selected.length > 0 && (
        <div className="phases-at" aria-live="polite">
          <small>Fases estimadas às {time(cursor)}</small>
          {selected.map(({ record, start, phase }) => (
            <div key={record.id}>
              <i style={{ background: tint(data, record.substance) }} />
              <span>
                {display(record.substance)} · {routeLabel(record.route)} ·{" "}
                {time(start)}
              </span>
              <b>{phase}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
export function Timeline({ item, data }: Props) {
  const [show, expand] = useState(false),
    [zoom, setZoom] = useState(1);
  const distinct = [
    ...new Map(item.records.map((r) => [group(r), r])).values(),
  ];
  const available =
    distinct.some((r) => info(r)?.duration) ||
    item.records.some(
      (r) => r.endTime && Date.parse(r.endTime) > Date.parse(r.time),
    ) ||
    !!item.events?.some((n) => n.time && n.visible !== false);
  const unknown = distinct.some((r) => !info(r)?.duration);
  const partial = distinct.some((r) => {
    const d = info(r)?.duration;
    return (
      d &&
      [d.onset, d.comeup, d.peak, d.offset].some((phase) => span(phase) == null)
    );
  });
  return (
    <div className="chart">
      {available ? (
        <Graph item={item} data={data} />
      ) : (
        <p>Sem duração disponível para estes registros.</p>
      )}
      {available && unknown && (
        <small>
          Registros sem duração no catálogo mostram apenas o horário ou o
          intervalo registrado.
        </small>
      )}
      {partial && (
        <small>
          Fases incompletas no catálogo. Trechos tracejados são incertos.
          Intervalos sem todas as fases aparecem sem curva.
        </small>
      )}
      <button onClick={() => expand(true)} className="chart-link">
        <Info size={15} /> Duração e limites da estimativa{" "}
        <Maximize2 size={15} />
      </button>
      {show && (
        <Sheet title="Linha do tempo" close={() => expand(false)}>
          {available && (
            <>
              <section>
                <Graph large zoom={zoom} data={data} item={item} />
              </section>
              <label>
                Zoom
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.25}
                  value={zoom}
                  onChange={(e) => setZoom(+e.target.value)}
                />
                {zoom}×
              </label>
            </>
          )}
          <p>
            Toque no gráfico para consultar o horário e as fases estimadas. A
            altura é relativa e as linhas tracejadas representam períodos
            incertos. As barras na base indicam intervalos registrados. O atraso
            por alimentação só se aplica a registros orais em horário único. As
            fases são estimadas separadamente e a soma pode diferir da duração
            total do catálogo. As curvas são estimativas do catálogo, não
            medições do organismo nem indicação de segurança para repetir uma
            dose ou dirigir.
          </p>
          {distinct.map((r) => (
            <section className="info" key={r.id}>
              <b style={{ color: tint(data, r.substance) }}>
                {display(r.substance)}
              </b>{" "}
              · {routeLabel(r.route)}
              <Durations duration={info(r)?.duration} />
            </section>
          ))}
        </Sheet>
      )}
    </div>
  );
}
