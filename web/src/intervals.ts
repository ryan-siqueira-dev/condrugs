import { canonical, lookup } from "./substances.ts";
import type { Intake } from "./store";
export type Sample = Pick<Intake, "time" | "substance">;
type Span = { start: number; end: number; opacity: number };
const hour = 3600000;
function midnight(date: string) {
  return new Date(date.slice(0, 10) + "T00:00").getTime();
}
// A sweep of the interval endpoints is equivalent to merging each level
// and subtracting full windows from residual ones in ToleranceChartCalculator.
export function windows(records: Sample[], start: string, until: string) {
  const left = midnight(start),
    limit = new Date(midnight(until));
  const right = limit.setDate(limit.getDate() + 1);
  const changes = new Map<string, Map<number, [number, number]>>(),
    missing = new Set<string>(),
    seen = new Set<string>();
  for (const r of records) {
    const name = canonical(r.substance),
      from = midnight(r.time),
      key = JSON.stringify([name, from]);
    if (from >= right || seen.has(key)) continue;
    seen.add(key);
    const t = lookup(name)?.tolerance,
      half = t?.halfToleranceInHours ?? 0,
      zero = t?.zeroToleranceInHours ?? 0;
    if (Math.max(half, zero) <= 24) {
      if (from >= left) missing.add(name);
      continue;
    }
    const events = changes.get(name) ?? new Map<number, [number, number]>();
    function mark(a: number, b: number, level: 0 | 1) {
      const lo = Math.max(left, a),
        hi = Math.min(right, b);
      if (lo >= hi) return;
      for (const x of [lo, hi]) {
        const point = events.get(x) ?? [0, 0];
        point[level] += x === lo ? 1 : -1;
        events.set(x, point);
      }
      changes.set(name, events);
    }
    const middle = half > 24 ? from + half * hour : from;
    mark(from, middle, 0);
    if (zero > 24) mark(middle, from + zero * hour, 1);
  }
  const bands = new Map<string, Span[]>(),
    days = new Map<string, number>();
  for (const [name, events] of changes) {
    let full = 0,
      residual = 0,
      last = left;
    const spans: Span[] = [];
    for (const [at, [df, dr]] of [...events].sort(([a], [b]) => a - b)) {
      if (full || residual) {
        const opacity = full ? 1 : 0.5,
          prior = spans.at(-1);
        if (prior && prior.opacity === opacity && prior.end === last)
          prior.end = at;
        else spans.push({ start: last, end: at, opacity });
      }
      full += df;
      residual += dr;
      last = at;
    }
    const covered = new Set<number>();
    for (const span of spans) {
      const d = new Date(span.start);
      d.setHours(0, 0, 0, 0);
      while (+d < span.end) {
        covered.add(+d);
        d.setDate(d.getDate() + 1);
      }
    }
    days.set(name, covered.size);
    bands.set(name, spans);
  }
  return { left, right, bands, days, missing };
}
