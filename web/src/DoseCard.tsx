import { classification, doseRanges, fmt, type Scale } from "./substances";
import "./dose.css";

type Range = ReturnType<typeof doseRanges>[number];
const clarifications = new Map([
  ["mg", "1 mg = 0,001 g"],
  ["µg", "1 µg = 0,001 mg = 0,000001 g"],
  ["mL", "1 mL = 0,001 L"],
]);

function describeRange({ label, min, max }: Range, unit: string) {
  const interval =
    min == null
      ? "abaixo de " + fmt(max!)
      : max == null
        ? "a partir de " + fmt(min)
        : fmt(min) + " a menos de " + fmt(max);
  return label + " (" + interval + " " + unit + ")";
}

function DoseScale({ ranges, unit }: { ranges: Range[]; unit: string }) {
  // The first threshold sits over its own label. Other limits separate bands.
  const full = ranges.length === 5;
  return (
    <div
      className={full ? "dose-scale" : "dose-partial"}
      role="list"
      aria-label="Faixas de referência"
    >
      {ranges.map((r) => (
        <div
          role="listitem"
          key={r.level}
          data-level={r.level}
          aria-label={describeRange(r, unit)}
        >
          {full ? (
            <>
              {r.level > 1 && <span className="dose-limit">{fmt(r.min!)}</span>}
              <span>
                {r.level === 0 ? (
                  <span className="dose-limit">{fmt(r.max!)}</span>
                ) : (
                  "–"
                )}
                <small>{r.label}</small>
              </span>
            </>
          ) : (
            describeRange(r, unit)
          )}
        </div>
      ))}
      {full && <span className="dose-scale-unit">{unit}</span>}
    </div>
  );
}

type Props = {
  custom?: boolean;
  scale?: Scale;
  amount: string;
  value?: number;
  setAmount: (s: string) => void;
  unit: string;
  setUnit: (s: string) => void;
  estimate: boolean;
  estimateDose: (v: boolean) => void;
  deviation: string;
  setDeviation: (s: string) => void;
};

export function DoseCard({
  custom,
  scale,
  amount,
  value,
  setAmount,
  unit,
  setUnit,
  estimate,
  estimateDose,
  deviation,
  setDeviation,
}: Props) {
  const units = unit.trim();
  const ranges = doseRanges(scale);
  const compatible = scale?.units === units && ranges.length > 0;
  const level = classification(
    { value, unit: units, estimate, deviation: undefined },
    scale,
  );
  const active = compatible ? ranges.find((r) => r.level === level) : undefined;
  const note = clarifications.get(units);
  let status = "";
  if (!ranges.length) status = "Referência indisponível para esta via.";
  else if (!compatible)
    status = "Referência disponível apenas em " + scale?.units + ".";
  else if (active) status = describeRange(active, units);
  else if (value != null) status = "Sem faixa para esta quantidade.";
  return (
    <>
      <section className="dose-card">
        {compatible && <DoseScale ranges={ranges} unit={units} />}
        <output role="status" id="dose-range" data-level={active?.level}>
          {status}
        </output>
        <div
          className={units.length > 6 ? "dose-fields long-unit" : "dose-fields"}
        >
          <input
            autoFocus
            data-initial-focus
            aria-label="Quantidade"
            aria-describedby="dose-range"
            inputMode="decimal"
            placeholder={custom ? "Quantidade" : "Dose pura"}
            data-level={active?.level}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <input
            readOnly={custom}
            aria-label="Unidade"
            list="units"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="Unidade"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
        </div>
        <datalist id="units">
          {[
            ...new Set([
              scale?.units,
              "mg",
              "g",
              "µg",
              "mL",
              "porção",
              "unidade",
            ]),
          ].map((n) => n && <option key={n} value={n} />)}
        </datalist>
        <label>
          Estimativa
          <input
            type="checkbox"
            checked={estimate}
            onChange={(e) => estimateDose(e.target.checked)}
          />
        </label>
        {estimate && (
          <label>
            Margem ±
            <input
              inputMode="decimal"
              aria-label="Margem ±"
              value={deviation}
              onChange={(e) => setDeviation(e.target.value)}
            />
            {units}
          </label>
        )}
      </section>
      {note && <small className="dose-note">{note}</small>}
    </>
  );
}
