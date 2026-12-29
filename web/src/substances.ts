import source from "./catalog.json" with { type: "json" };
import type { Experience, Intake, Journal } from "./store";
export const routes: Record<string, string> = {
  oral: "Oral",
  sublingual: "Sublingual",
  buccal: "Bucal",
  insufflated: "Intranasal",
  rectal: "Retal",
  transdermal: "Transdérmica",
  subcutaneous: "Subcutânea",
  intramuscular: "Intramuscular",
  intravenous: "Intravenosa",
  smoked: "Fumada",
  inhaled: "Inalada",
};
export const phases = {
  onset: "Início",
  comeup: "Subida",
  peak: "Pico",
  offset: "Declínio",
  total: "Total",
  afterglow: "Efeitos residuais",
};
export type Range = { min?: number; max?: number; units: string };
export type Duration = Partial<Record<keyof typeof phases, Range>>;
export type Scale = {
  units: string;
  lightMin?: number;
  commonMin?: number;
  strongMin?: number;
  heavyMin?: number;
};
export const warnings = {
  dangerous: "Perigosa",
  unsafe: "Arriscada",
  uncertain: "Incerta",
};
export type Substance = {
  name: string;
  commonNames: string[];
  url?: string;
  categories: string[];
  roas: { name: string; duration?: Duration; dose?: Scale }[];
  summary?: string;
  effectsSummary?: string;
  addictionPotential?: string;
  toxicities?: string[];
  saferUse?: string[];
  generalRisks?: string;
  longtermRisks?: string;
  interactions?: Record<keyof typeof warnings, string[]>;
  tolerance?: {
    full?: string;
    half?: string;
    zero?: string;
    zeroToleranceInHours?: number;
    halfToleranceInHours?: number;
  };
  crossTolerances?: string[];
};
export const catalog: Substance[] = source.substances;
const translations: Record<string, string> = {
  Caffeine: "Cafeína",
  Alcohol: "Álcool",
  Nicotine: "Nicotina",
  Ketamine: "Cetamina",
  Amphetamine: "Anfetamina",
  Cocaine: "Cocaína",
  Melatonin: "Melatonina",
  Morphine: "Morfina",
  Heroin: "Heroína",
  Methamphetamine: "Metanfetamina",
  Psilocybin: "Psilocibina",
};
export const display = (name: string) =>
  Object.hasOwn(translations, name) ? translations[name] : name;
export const clean = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const byName = new Map(catalog.map((s) => [clean(s.name), s]));
const aliases = new Map<string, Substance | null>();
for (const s of catalog)
  for (const a of [...s.commonNames, display(s.name)]) {
    const key = clean(a);
    aliases.set(key, aliases.has(key) && aliases.get(key) !== s ? null : s);
  }
export const lookup = (s: string) =>
  byName.get(clean(s)) ?? aliases.get(clean(s)) ?? undefined;
export const canonical = (s: string) => lookup(s)?.name ?? s.trim();
export const routeKey = (s: string) =>
  Object.keys(routes).find(
    (k) => clean(s) === k || clean(routes[k]) === clean(s),
  ) ?? clean(s);
export const routeLabel = (s: string) =>
  routes[routeKey(s)] || s || "Via desconhecida";
export const info = (r: Intake) =>
  lookup(r.substance)?.roas.find((a) => a.name === routeKey(r.route));
export const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { maximumSignificantDigits: 10 });
export const parseAmount = (r: Intake) => {
  if (r.value != null)
    return {
      value: r.value,
      unit: r.unit ?? "",
      estimate: !!r.estimate,
      deviation: r.deviation,
    };
  const m =
    /^\s*(~|≈)?\s*(\d+(?:[.,]\d+)?)\s*(?:±\s*(\d+(?:[.,]\d+)?))?\s*([\p{L}µμ][\p{L}µμ /#]*)\s*$/u.exec(
      r.amount,
    );
  if (!m || !Number.isFinite(Number(m[2].replace(",", "."))))
    return {
      value: undefined,
      unit: r.unit ?? "",
      estimate: !!r.estimate,
      deviation: r.deviation,
    };
  return {
    value: Number(m[2].replace(",", ".")),
    unit: m[4].trim(),
    estimate: !!(m[1] || m[3]),
    deviation: m[3] ? Number(m[3].replace(",", ".")) : undefined,
  };
};
type Amount = ReturnType<typeof parseAmount>;
export function describe(a: Amount) {
  if (a.value === undefined) return "Dose desconhecida";
  return (
    (a.estimate && !a.deviation ? "≈ " : "") +
    fmt(a.value) +
    (a.deviation ? " ± " + fmt(a.deviation) : "") +
    " " +
    a.unit
  );
}
type DoseRange = {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  min?: number;
  max?: number;
};
export function doseRanges(scale?: Scale): DoseRange[] {
  if (!scale?.units.trim()) return [];
  const { lightMin: l, commonMin: c, strongMin: s, heavyMin: h } = scale;
  let previous = 0;
  for (const limit of [l, c, s, h]) {
    if (limit == null) continue;
    if (!Number.isFinite(limit) || limit <= previous) return [];
    previous = limit;
  }

  const ranges: DoseRange[] = [];
  if (l != null) ranges.push({ level: 0, label: "Limiar", max: l });
  if (l != null && c != null)
    ranges.push({ level: 1, label: "Leve", min: l, max: c });
  if (c != null && s != null)
    ranges.push({ level: 2, label: "Comum", min: c, max: s });
  if (s != null && h != null)
    ranges.push({ level: 3, label: "Forte", min: s, max: h });
  if (h != null) ranges.push({ level: 4, label: "Pesada", min: h });
  return ranges;
}
export function classification(a: Amount, scale?: Scale) {
  if (!scale || scale.units !== a.unit || a.value == null) return;
  const { lightMin: l, commonMin: c, strongMin: s, heavyMin: h } = scale;
  const v = a.value;
  if (l != null && v < l) return 0;
  if (l != null && c != null && v >= l && v < c) return 1;
  if (c != null && s != null && v >= c && v < s) return 2;
  if (s != null && h != null && v >= s && v < h) return 3;
  if (h != null && h > 0 && v >= h) return 4;
}
export function dots(a: Amount, scale?: Scale) {
  const level = classification(a, scale);
  if (level !== 4 || !scale?.heavyMin || a.value == null) return level;
  return (
    4 * Math.floor(a.value / scale.heavyMin) +
    (classification({ ...a, value: a.value % scale.heavyMin }, scale) ?? 0)
  );
}
export function totals(records: Intake[]) {
  const mine = records.filter((r) => !r.consumer);
  const groups = Map.groupBy(mine, (r) => canonical(r.substance));
  return [...groups]
    .filter(([, items]) => items.length > 1)
    .flatMap(([name, items]) =>
      [...Map.groupBy(items, (r) => routeKey(r.route))].map(([route, rows]) => {
        const amounts = rows.map(parseAmount),
          unit = amounts[0].unit;
        const sum = amounts.reduce((n, x) => n + (x.value ?? NaN), 0);
        const value =
          unit && amounts.every((a) => a.unit === unit) && Number.isFinite(sum)
            ? Number(sum.toPrecision(12))
            : undefined;
        const amount = {
          value,
          unit,
          estimate: amounts.some((a) => a.estimate),
          deviation: amounts.reduce((s, a) => s + (a.deviation ?? 0), 0),
        };
        return {
          name,
          route,
          amount,
          count: rows.length,
          level: dots(amount, info(rows[0])?.dose),
        };
      }),
    );
}
const groups: Record<string, string[]> = source.groups;
export const levels = Object.keys(warnings) as Array<keyof typeof warnings>;
function interactionFrom(from: string, to: string) {
  const entries = lookup(from)?.interactions;
  if (!entries) return;
  const target = lookup(to);
  const names = levels.map((key) =>
    (entries[key] ?? []).flatMap((n) => groups[n] ?? [n]),
  );
  for (const match of [
    (n: string) => n === to,
    (n: string) =>
      n.includes("x") &&
      new RegExp(
        "^" +
          n.replace(/[.*+?^$()|[\]{}\\]/g, "\\$&").replaceAll("x", "\\S{1,2}") +
          "$",
        "i",
      ).test(to),
    (n: string) => target?.categories.some((c) => clean(n).includes(clean(c))),
  ]) {
    const index = names.findIndex((set) => set.some(match));
    if (index !== -1) return levels[index];
  }
}
export function interactions(records: Intake[]) {
  const names = [
    ...new Set(
      records.filter((r) => !r.consumer).map((r) => canonical(r.substance)),
    ),
  ];
  return names.flatMap((a, i) =>
    names.slice(i + 1).flatMap((b) => {
      const both = [interactionFrom(a, b), interactionFrom(b, a)];
      const level = levels.find((k) => both.includes(k));
      return level ? [{ a, b, level }] : [];
    }),
  );
}
const hour = 3600000;
export function closest(items: Experience[], time: string) {
  const t = Date.parse(time);
  return [...items]
    .sort((a, b) => b.records[0].time.localeCompare(a.records[0].time))
    .find((e) => {
      const start = Date.parse(e.records[0].time),
        last = Date.parse(e.records.at(-1)!.time);
      return (
        Math.abs(start - t) < 60 * hour &&
        t >= start - 3 * hour &&
        t <= Math.max(start + 15 * hour, last + 3 * hour)
      );
    });
}
export const swatches = [
  "#f38b2b",
  "#08b8bd",
  "#e4417b",
  "#8a63d9",
  "#3486ee",
  "#31b969",
  "#bd8559",
  "#edb900",
  "#d04ddd",
  "#ea5047",
];
export function tint(data: Journal, name: string) {
  name = canonical(name);
  return (
    data.profiles?.[name]?.color ??
    (name === "Caffeine"
      ? swatches[0]
      : swatches[
          Array.from(name).reduce(
            (s, c) => (s * 31 + c.charCodeAt(0)) >>> 0,
            0,
          ) % swatches.length
        ])
  );
}

// Compare only the current record with earlier personal entries. Unrelated
// combinations must not leak into alerts while editing a different record.
export function entryAlerts(
  current: Intake,
  owner: Experience | undefined,
  items: Experience[],
) {
  if (current.consumer) return [];
  const time = Date.parse(current.time);
  const seen = new Set<string>([canonical(current.substance)]);
  const alerts: ReturnType<typeof interactions> = [];
  for (const item of items)
    for (const other of item.records) {
      if (other.consumer || other.id === current.id) continue;
      const ago = time - Date.parse(other.time);
      if (item.id !== owner?.id && !(ago >= 0 && ago < 48 * hour)) continue;
      const name = canonical(other.substance);
      if (!seen.has(name)) {
        seen.add(name);
        alerts.push(...interactions([current, other]));
      }
    }
  return alerts;
}

// StatsScreen.swift splits the bar, but counts one occurrence per distinct
// personal substance in the ranking, regardless of repeated entries.
export function experienceShares(records: Intake[], filter = "") {
  const names = [
    ...new Set(
      records.filter((r) => !r.consumer).map((r) => canonical(r.substance)),
    ),
  ].filter((n) => !filter || n === filter);
  return names.map((name) => ({ name, weight: 1 / names.length }));
}

// Leave a marker for offline reconciliation. Removing a catalog profile
// never removes a historical entry. Renaming moves its references together.
export function changeProfile(data: Journal, previous: string, next: string) {
  const profiles = { ...data.profiles, [previous]: { deleted: true } };
  const favorites = data.favorites.flatMap((n) =>
    n === previous ? (next ? [next] : []) : [n],
  );
  const units = Object.fromEntries(
    Object.entries(data.units ?? {}).map(([id, u]) => [
      id,
      u.substanceName !== previous
        ? u
        : next
          ? { ...u, substanceName: next }
          : { ...u, isArchived: true },
    ]),
  );
  const experiences = !next
    ? data.experiences
    : data.experiences.map((e) =>
        e.records.some((r) => r.substance === previous)
          ? {
              ...e,
              updatedAt: new Date().toISOString(),
              records: e.records.map((r) =>
                r.substance === previous ? { ...r, substance: next } : r,
              ),
            }
          : e,
      );
  return { ...data, profiles, experiences, units, favorites };
}
