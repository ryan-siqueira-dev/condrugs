// Adapted from TimelineModel, GroupDrawable and the Swift timeline drawables (GPL-3.0).
import {
  canonical,
  classification,
  info,
  parseAmount,
  routeKey,
  type Range,
} from "./substances.ts";
import type { Intake } from "./store";
export type Point = [number, number];
const hour = 3600000;
const unitMs: Record<string, number> = {
  seconds: 1000,
  minutes: 60000,
  hours: hour,
  days: 24 * hour,
};
export function span(r?: Range, weight = 0.5) {
  if (
    r?.min == null ||
    r.max == null ||
    r.min > r.max ||
    r.min < 0 ||
    !unitMs[r.units]
  )
    return;
  return (r.min + (r.max - r.min) * weight) * unitMs[r.units];
}
export function heightAt(points: Point[], x: number) {
  for (let i = 1; i < points.length; i++) {
    const [a, y] = points[i - 1],
      [b, z] = points[i];
    if (x >= a && x < b) return y + ((z - y) * (x - a)) / (b - a);
  }
  return 0;
}
// An interval represents a uniform spread. Integrate the linear segments
// analytically over the sliding interval, sampling only for display.
function spread(points: Point[], duration: number) {
  if (!duration) return points;
  // FullCumulativeTimelines samples from the end of onset, in 30 steps.
  const start = points[1][0],
    end = points.at(-1)![0] + duration;
  return Array.from({ length: 31 }, (_, step): Point => {
    if (step === 0) return [start, 0];
    if (step === 30) return [end, 0];
    const x = start + ((end - start) * step) / 30;
    let integral = 0;
    for (let i = 1; i < points.length; i++) {
      const [a, y] = points[i - 1],
        [b, z] = points[i];
      const left = Math.max(a, x - duration),
        right = Math.min(b, x);
      if (right > left)
        integral +=
          (right - left) * (y + ((z - y) * ((left + right) / 2 - a)) / (b - a));
    }
    return [x, integral / duration];
  });
}
function line(r: Intake, avg: number) {
  const start = Date.parse(r.time),
    duration = Math.max(0, Date.parse(r.endTime ?? r.time) - start);
  const { dose, duration: d } = info(r) ?? {},
    amount = parseAmount(r);
  const standard =
    dose?.commonMin != null && dose.strongMin != null
      ? (dose.commonMin + dose.strongMin) / 2
      : avg;
  const height =
    amount.value != null &&
    (!dose || amount.unit === dose.units) &&
    standard > 0
      ? amount.value / standard
      : 1;
  // Swift uses the midpoint for longer intervals, including the boundary.
  const peakMin = span(d?.peak, 0);
  const w =
    duration > 0 && peakMin != null && duration >= peakMin
      ? 0.5
      : (classification(amount, dose) ?? 2) / 4;
  const lengths = [
    span(d?.onset),
    span(d?.comeup),
    span(d?.peak, w),
    span(d?.offset, w),
  ];
  const total = span(d?.total, w);
  const delay =
    !duration && routeKey(r.route) === "oral" ? (r.delay ?? 0) * hour : 0;
  let t = start + delay;
  const points: Point[] = [[start, 0]];
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i];
    if (length == null) break;
    t += length;
    points.push([t, i === 1 || i === 2 ? height : 0]);
  }
  const full = points.length === 5;
  let dashedFrom: number | undefined;
  if (!full && duration) {
    // GroupDrawable only draws a time bracket for incomplete range data.
    points.length = 1;
  } else if (!full && total && start + delay + total > t) {
    dashedFrom = t;
    if (points.length === 1 && delay > 0) points.push([t, 0]);
    // The archived total-only and onset+total drawables round the dotted
    // section at its apex. Sample the same quadratic for stroke and fill.
    const smooth = (end: number, value: number, rising: boolean) => {
      const [x, y] = points.at(-1)!;

      const control = rising ? value : y;
      for (let i = 1; i <= 16; i++) {
        const f = i / 16;
        points.push([
          x + f * (end - x),
          (1 - f) ** 2 * y + 2 * (1 - f) * f * control + f * f * value,
        ]);
      }
    };
    const end = start + delay + total;
    if (points.length <= 2) {
      const top =
        lengths[0] == null
          ? (span(d?.total, 0) ?? total) / 2
          : (start + delay + total - t) / 2;
      smooth(t + top, height, true);
      smooth(end, 0, false);
    } else if (points.length === 3) smooth(end, 0, false);
    else points.push([end, 0]);
  }
  return {
    full,
    points: full ? spread(points, duration) : points,
    dashedFrom,
    start,
    end: start + duration,
    record: r,
  };
}
export function curves(records: Intake[], individual = false) {
  const ordered = [...records].sort(
    (a, b) => Date.parse(a.time) - Date.parse(b.time),
  );
  const groups = Map.groupBy(ordered, (r) =>
    JSON.stringify([
      r.consumer ?? "",
      canonical(r.substance),
      routeKey(r.route),
    ]),
  );
  return [...groups.values()].flatMap((rows) => {
    const known = rows
      .map(parseAmount)
      .map((a) => a.value)
      .filter((v) => v != null);
    const avg = known.reduce((a, b) => a + b, 0) / Math.max(1, known.length);
    const lines = rows.map((row) => line(row, avg));
    const separate = (l: ReturnType<typeof line>) => ({ ...l, markers: [l] });
    if (individual || lines.length === 1 || lines.some((l) => !l.full))
      return lines.map(separate);
    const xs = [
      ...new Set(lines.flatMap((l) => l.points.map((p) => p[0]))),
    ].sort((a, b) => a - b);
    const points = xs.map((x): Point => [
      x,
      lines.reduce((s, l) => s + heightAt(l.points, x), 0),
    ]);
    return [{ ...lines[0], points, markers: lines }];
  });
}

// Keep overlapping intervals in separate rows and reuse the first free row.
export function intervalRows<T extends { start: number; end: number }>(
  markers: T[],
) {
  const ends: number[] = [];
  return markers
    .filter((m) => m.end > m.start)
    .sort((a, b) => a.start - b.start)
    .map((m) => {
      const free = ends.findIndex((end) => end <= m.start);
      const row = free === -1 ? ends.length : free;
      ends[row] = m.end;
      return { ...m, row };
    });
}
