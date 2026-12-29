import { useState } from "react";
import { Sheet, arrow } from "./shared";
import type { Props } from "./Entry";
import { fmt } from "./substances";
import { sprayValues } from "./units";
const positive = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
export function Sprays({ data, commit }: Props) {
  const [open, show] = useState(false),
    [adding, add] = useState(false),
    [unit, choose] = useState("mg");
  const [per, perSet] = useState(""),
    [amount, fill] = useState(""),
    [weight, byWeight] = useState(false),
    [purity, puritySet] = useState("");
  const sprays = Object.entries(data.sprays ?? {}).filter(
    ([, v]) => !v.deleted,
  );
  const [id, spray] =
    sprays.find(([id]) => id === data.settings?.preferredSpray) ??
    sprays[0] ??
    [];
  const result =
    spray &&
    sprayValues(
      spray,
      positive(per),
      positive(amount),
      weight,
      positive(purity),
    );
  function prefer(preferredSpray: string) {
    return commit({ ...data, settings: { ...data.settings, preferredSpray } });
  }
  return (
    <>
      <section>
        <button className="row" onClick={() => show(true)}>
          <span className="grow">Calculadora de spray</span>
          {arrow}
        </button>
      </section>
      {open && (
        <Sheet
          title={adding ? "Novo spray" : "Calculadora de spray"}
          close={() => (adding ? add(false) : show(false))}
        >
          {adding ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  name = String(f.get("name")).trim(),
                  contentInMl = positive(String(f.get("volume"))),
                  numSprays = positive(String(f.get("count")));
                if (!name || !contentInMl || !numSprays) return;
                const key = crypto.randomUUID();
                if (
                  await commit({
                    ...data,
                    settings: { ...data.settings, preferredSpray: key },
                    sprays: {
                      ...data.sprays,
                      [key]: { name, contentInMl, numSprays },
                    },
                  })
                )
                  add(false);
              }}
            >
              <section>
                <label>
                  Nome
                  <input name="name" required pattern=".*\S.*" />
                </label>
                <label>
                  Volume (mL)
                  <input
                    required
                    name="volume"
                    type="number"
                    min="0.000001"
                    step="any"
                  />
                </label>
                <label>
                  Acionamentos
                  <input required name="count" type="number" min="1" step="1" />
                </label>
              </section>
              <button className="primary">Salvar spray</button>
            </form>
          ) : (
            <>
              <button onClick={() => add(true)}>＋ Novo spray</button>
              {spray && (
                <>
                  <section>
                    <label>
                      Frasco
                      <select
                        aria-label="Frasco"
                        value={id}
                        onChange={(e) => void prefer(e.target.value)}
                      >
                        {sprays.map(([k, s]) => (
                          <option key={k} value={k}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="row">
                      {fmt(spray.contentInMl)} mL · {fmt(spray.numSprays)}{" "}
                      acionamentos
                    </div>
                    <button
                      className="row red"
                      onClick={() => {
                        if (confirm("Excluir este spray?"))
                          void commit({
                            ...data,
                            sprays: {
                              ...data.sprays,
                              [id]: { ...spray, deleted: true },
                            },
                          });
                      }}
                    >
                      Excluir spray
                    </button>
                  </section>
                  <div className="segmented">
                    {["Volume conhecido", "Massa conhecida"].map((v, i) => (
                      <button
                        key={v}
                        aria-pressed={weight === !!i}
                        onClick={() => {
                          byWeight(!!i);
                          fill("");
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <section>
                    <label>
                      Unidade
                      <select
                        value={unit}
                        onChange={(e) => {
                          choose(e.target.value);
                          perSet("");
                          fill("");
                        }}
                      >
                        <option>mg</option>
                        <option>µg</option>
                      </select>
                    </label>
                    <label>
                      Massa por acionamento ({unit})
                      <input
                        inputMode="decimal"
                        value={per}
                        onChange={(e) => perSet(e.target.value)}
                      />
                    </label>
                    <label>
                      {weight ? "Massa total (" + unit + ")" : "Volume (mL)"}
                      <input
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => fill(e.target.value)}
                      />
                    </label>
                    <label>
                      Pureza (%)
                      <input
                        inputMode="decimal"
                        placeholder="Opcional"
                        value={purity}
                        onChange={(e) => puritySet(e.target.value)}
                      />
                    </label>
                  </section>
                  {result ? (
                    <section className="info">
                      <b>
                        {weight
                          ? fmt(result.volume) + " mL"
                          : fmt(result.mass) + " " + unit}
                      </b>
                      {result.adjusted != null ? (
                        <p>
                          Massa ajustada · {fmt(result.adjusted)} {unit}
                        </p>
                      ) : (
                        purity && <p>Confira a porcentagem.</p>
                      )}
                    </section>
                  ) : (
                    <p>
                      Informe valores positivos para os dois campos da
                      conversão.
                    </p>
                  )}
                </>
              )}
              <p>
                Conversão matemática do arquivo iOS. Não verifica a precisão do
                frasco, a pureza ou a segurança de uma dose.
              </p>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
