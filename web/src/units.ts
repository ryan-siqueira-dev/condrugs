import { z } from "zod";
export const unitSchema = z.object({
  name: z.string(),
  substanceName: z.string(),
  administrationRoute: z.string(),
  unit: z.string(),
  unitPlural: z.string(),
  originalUnit: z.string(),
  dose: z.number().nonnegative().optional(),
  isEstimate: z.boolean(),
  estimatedDoseStandardDeviation: z.number().nonnegative().optional(),
  isArchived: z.boolean(),
  note: z.string(),
  creationDate: z.number().nonnegative(),
});
export type CustomUnit = z.infer<typeof unitSchema>;
export function convert(
  u: CustomUnit,
  count: number | undefined,
  estimate: boolean,
  margin?: number,
) {
  const value = count != null && u.dose != null ? count * u.dose : undefined;
  const dx = estimate ? (margin ?? 0) : 0,
    dy = u.isEstimate ? (u.estimatedDoseStandardDeviation ?? 0) : 0;
  return {
    value,
    unit: u.originalUnit,
    amount: value == null ? "" : value + " " + u.originalUnit,
    estimate: estimate || u.isEstimate,
    deviation:
      value == null
        ? undefined
        : Math.hypot(dx * u.dose!, dy * count!, dx * dy) || undefined,
    originalAmount:
      count == null
        ? undefined
        : [
            estimate ? "≈" : "",
            count,
            dx ? "± " + dx : "",
            (count !== 1 && u.unitPlural) || u.unit,
          ]
            .filter((x) => x !== "")
            .join(" "),
  };
}

// SprayCalculatorScreen-ViewModel.swift. Keep the edited field as the sole
// input so that formatting the other one never feeds a rounded value back.
export function sprayValues(
  spray: { numSprays: number; contentInMl: number },
  per: number | undefined,
  amount: number | undefined,
  byWeight: boolean,
  purity?: number,
) {
  if (!per || !amount || per <= 0 || amount <= 0) return;
  const ratio = (spray.numSprays * per) / spray.contentInMl;
  const mass = byWeight ? amount : amount * ratio,
    volume = byWeight ? amount / ratio : amount;
  if (
    !Number.isFinite(mass) ||
    !Number.isFinite(volume) ||
    mass <= 0 ||
    volume <= 0
  )
    return;
  const adjusted =
    purity && purity > 0 && purity <= 100 ? (mass * 100) / purity : undefined;
  return {
    mass,
    volume,
    adjusted: Number.isFinite(adjusted) ? adjusted : undefined,
  };
}
