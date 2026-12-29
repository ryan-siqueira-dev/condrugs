import { z } from "zod";
import type { Journal, Experience } from "./store";
const millis = z.number().int().nonnegative();
const text = z.string().nullish();
const native = z.object({
  experiences: z.array(
    z.object({
      title: text,
      creationDate: millis,
      text,
      isFavorite: z.boolean().optional(),
      location: z
        .object({ name: text, latitude: z.number(), longitude: z.number() })
        .nullish(),
      ingestions: z
        .array(
          z.object({
            time: millis,
            endTime: millis.nullish(),
            substanceName: z.string().min(1),
            dose: z.number().nonnegative().nullish(),
            units: text,
            notes: text,
            administrationRoute: text,
            consumerName: text,
            stomachFullness: text,
            isDoseAnEstimate: z.boolean().optional(),
            estimatedDoseStandardDeviation: z.number().nullish(),
            customUnitId: z.number().nullish(),
          }),
        )
        .min(1),
      ratings: z
        .array(z.object({ time: millis.nullish(), option: z.string() }))
        .optional(),
      timedNotes: z
        .array(
          z.object({
            time: millis,
            note: z.string(),
            color: text,
            isPartOfTimeline: z.boolean().optional(),
          }),
        )
        .optional(),
    }),
  ),
  customUnits: z
    .array(
      z.object({
        id: z.number(),
        name: text,
        substanceName: text,
        administrationRoute: text,
        note: text,
        creationDate: millis.optional(),
        isArchived: z.boolean().optional(),
        originalUnit: z.string(),
        unit: text,
        unitPlural: text,
        estimatedDoseStandardDeviation: z.number().nonnegative().nullish(),
        dose: z.number().nullish(),
        isEstimate: z.boolean(),
      }),
    )
    .optional(),
  customSubstances: z
    .array(z.object({ name: z.string(), units: text, description: text }))
    .optional(),
  substanceCompanions: z
    .array(z.object({ substanceName: z.string(), color: z.string() }))
    .optional(),
});
const palette: Record<string, string> = {
  red: "#ff3b30",
  teal: "#30b0c7",
  orange: "#ff9500",
  green: "#34c759",
  blue: "#007aff",
  indigo: "#5856d6",
  yellow: "#f4c400",
  purple: "#af52de",
  pink: "#ff2d55",
  brown: "#a2845e",
  mint: "#00bfa5",
  cyan: "#32ade6",
  gray: "#8e8e93",
};
const delays: Record<string, number> = {
  quarterfull: 0.75,
  halffull: 1.5,
  full: 3,
  veryfull: 4,
};
const date = (ms: number) =>
  new Date(ms - new Date(ms).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 23);
export function nativeJournal(input: unknown): Journal {
  const file = native.parse(input);
  const profiles: NonNullable<Journal["profiles"]> = {};
  for (const c of file.substanceCompanions ?? [])
    profiles[c.substanceName] = { color: palette[c.color.toLowerCase()] };
  for (const c of file.customSubstances ?? [])
    profiles[c.name] = {
      ...profiles[c.name],
      unit: c.units ?? "",
      description: c.description ?? "",
      custom: true,
    };
  const customUnits = new Map(file.customUnits?.map((u) => [u.id, u]));
  const units: NonNullable<Journal["units"]> = {};
  const byUnit = new Map(
    file.experiences
      .flatMap((e) => e.ingestions)
      .filter((r) => r.customUnitId != null)
      .map((r) => [r.customUnitId, r]),
  );
  for (const u of file.customUnits ?? []) {
    const r = byUnit.get(u.id);
    const substanceName = u.substanceName ?? r?.substanceName;
    if (!substanceName || !u.unit) continue;
    units["ios-" + (u.creationDate ?? 0) + "-" + u.id] = {
      name: u.name || u.unit,
      substanceName,
      administrationRoute: (
        u.administrationRoute ??
        r?.administrationRoute ??
        ""
      ).toLowerCase(),
      creationDate: u.creationDate ?? 0,
      unit: u.unit,
      unitPlural: u.unitPlural ?? "",
      originalUnit: u.originalUnit,
      dose: u.dose ?? undefined,
      isEstimate: u.isEstimate,
      estimatedDoseStandardDeviation:
        u.estimatedDoseStandardDeviation ?? undefined,
      isArchived: !!u.isArchived,
      note: u.note ?? "",
    };
  }
  const ids = new Set<string>();
  const experiences = file.experiences.map((e): Experience => {
    let id = "ios-" + e.creationDate;
    for (let i = 1; ids.has(id); i++) id = "ios-" + e.creationDate + "-" + i;
    ids.add(id);
    const records = e.ingestions
      .map((r, i) => {
        const custom =
          r.customUnitId == null ? undefined : customUnits.get(r.customUnitId);
        const count = r.dose ?? undefined;
        const perUnit = r.customUnitId == null ? 1 : custom?.dose;
        const value =
          count != null && perUnit != null ? count * perUnit : undefined;
        const unit = custom?.originalUnit ?? r.units ?? "";
        const sourceUnit =
          (count !== 1 && custom?.unitPlural) || custom?.unit || r.units || "";
        const originalAmount =
          r.customUnitId != null && count != null
            ? [
                r.isDoseAnEstimate ? "≈" : "",
                count,
                r.estimatedDoseStandardDeviation
                  ? "± " + r.estimatedDoseStandardDeviation
                  : "",
                sourceUnit,
              ]
                .filter((v) => v !== "")
                .join(" ")
            : undefined;
        // Same independent product variance as CustomUnitDose.swift.
        const dx = r.isDoseAnEstimate
          ? (r.estimatedDoseStandardDeviation ?? 0)
          : 0;
        const dy = custom?.isEstimate
          ? (custom.estimatedDoseStandardDeviation ?? 0)
          : 0;
        const deviation =
          count != null && perUnit != null
            ? Math.hypot(dx * perUnit, dy * count, dx * dy) || undefined
            : undefined;
        return {
          id: id + "-r" + i,
          time: date(r.time),
          endTime: r.endTime ? date(r.endTime) : undefined,
          substance: r.substanceName,
          amount: value === undefined ? "" : value + " " + unit,
          unit,
          value,
          estimate: r.isDoseAnEstimate || custom?.isEstimate,
          deviation,
          originalAmount,
          route: r.administrationRoute?.toLowerCase() ?? "",
          consumer: r.consumerName ?? undefined,
          delay:
            delays[
              (r.stomachFullness ?? "").toLowerCase().replaceAll("_", "")
            ] ?? 0,
          notes: r.notes ?? "",
        };
      })
      .sort((a, b) => a.time.localeCompare(b.time));
    return {
      id,
      records,
      title: e.title ?? "",
      favorite: !!e.isFavorite,
      notes: e.text ?? "",
      updatedAt: new Date(e.creationDate).toISOString(),
      location: e.location?.name ?? undefined,
      coordinates: e.location
        ? [e.location.latitude, e.location.longitude]
        : undefined,
      events: [
        ...(e.ratings ?? []).map((r, i) => ({
          id: id + "-a" + i,
          time: r.time == null ? "" : date(r.time),
          text:
            new Map([
              ["minus", "−"],
              ["plus", "+"],
              ["twoPlus", "++"],
              ["threePlus", "+++"],
              ["fourPlus", "++++"],
              ["plusMinus", "±"],
            ]).get(r.option) ?? r.option,
          kind: "rating" as const,
        })),
        ...(e.timedNotes ?? []).map((n, i) => ({
          id: id + "-n" + i,
          time: date(n.time),
          text: n.note,
          visible: n.isPartOfTimeline,
          color: palette[n.color?.toLowerCase() ?? ""],
          kind: "note" as const,
        })),
      ],
    };
  });
  return {
    experiences,
    units,
    profiles,
    theme: "auto",
    favorites: [],
    deleted: {},
  };
}
