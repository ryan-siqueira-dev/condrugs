import { useState } from "react";
import type { Props } from "./Entry";
import { Sheet, arrow } from "./shared";
import { display, canonical, routeLabel, routes, fmt } from "./substances";
import { namesInCatalog } from "./pages";
import type { CustomUnit } from "./units";
export function Units({
  data,
  commit,
  close,
  substance = "",
  route = "",
}: Props & { close: () => void; substance?: string; route?: string }) {
  const [archive, toggle] = useState(false),
    [key, edit] = useState(""),
    [draft, set] = useState<CustomUnit>();
  const units = Object.entries(data.units ?? {}).filter(
    ([, u]) => u.isArchived === archive,
  );
  function patch(fields: Partial<CustomUnit>) {
    set({ ...draft!, ...fields });
  }
  async function save(id: string, u: CustomUnit) {
    if (await commit({ ...data, units: { ...data.units, [id]: u } })) {
      if (substance) close();
      else set(undefined);
    }
  }
  if (!draft)
    return (
      <Sheet title="Unidades personalizadas" close={close}>
        <button
          onClick={() => {
            edit(crypto.randomUUID());
            set({
              name: "",
              substanceName: substance,
              administrationRoute: route,
              unit: "",
              unitPlural: "",
              originalUnit: "",
              isEstimate: false,
              isArchived: false,
              note: "",
              creationDate: Date.now(),
            });
          }}
        >
          ＋ Nova unidade
        </button>
        <button onClick={() => toggle(!archive)}>
          {archive ? "Ver ativas" : "Ver arquivadas"}
        </button>
        <section>
          {units.map(([id, u]) => (
            <button
              key={id}
              className="row"
              onClick={() => {
                edit(id);
                set(u);
              }}
            >
              <span className="grow">
                {u.name}
                <small>
                  {display(u.substanceName)} ·{" "}
                  {routeLabel(u.administrationRoute)} ·{" "}
                  {u.dose == null
                    ? "Quantidade desconhecida"
                    : fmt(u.dose) + " " + u.originalUnit}
                </small>
              </span>
              {arrow}
            </button>
          ))}
        </section>
        {!units.length && (
          <p>Nenhuma unidade {archive ? "arquivada" : "ativa"}.</p>
        )}
        <p>
          Editar ou arquivar uma unidade preserva os valores de registros
          anteriores.
        </p>
      </Sheet>
    );
  return (
    <Sheet
      title={data.units?.[key] ? "Editar unidade" : "Nova unidade"}
      close={() => set(undefined)}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(key, {
            ...draft,
            substanceName: canonical(draft.substanceName),
            estimatedDoseStandardDeviation: draft.isEstimate
              ? draft.estimatedDoseStandardDeviation
              : undefined,
          });
        }}
      >
        <section>
          {(["name", "substanceName"] as const).map((k, i) => (
            <label key={k}>
              {["Nome", "Substância"][i]}
              <input
                required
                pattern=".*\S.*"
                list={i ? "catalog-list" : undefined}
                value={draft[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
          <datalist id="catalog-list">
            {namesInCatalog(data).map((n) => (
              <option key={n} value={display(n)} />
            ))}
          </datalist>
          <label>
            Via
            <select
              aria-label="Via"
              value={draft.administrationRoute}
              onChange={(e) => patch({ administrationRoute: e.target.value })}
            >
              {[
                ...new Set([
                  "",
                  ...Object.keys(routes),
                  draft.administrationRoute,
                ]),
              ].map((k) => (
                <option key={k} value={k}>
                  {routeLabel(k)}
                </option>
              ))}
            </select>
          </label>
        </section>
        <section>
          {(["unit", "unitPlural", "originalUnit"] as const).map((k, i) => (
            <label key={k}>
              {["Singular", "Plural", "Unidade de base"][i]}
              <input
                required={i !== 1}
                pattern=".*\S.*"
                value={draft[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Valor por unidade
            <input
              type="number"
              step="any"
              min="0"
              placeholder="Desconhecido"
              value={draft.dose ?? ""}
              onChange={(e) =>
                patch({
                  dose:
                    e.target.value === "" ? undefined : e.target.valueAsNumber,
                })
              }
            />
          </label>
          <label>
            Estimativa
            <input
              type="checkbox"
              checked={draft.isEstimate}
              onChange={(e) => patch({ isEstimate: e.target.checked })}
            />
          </label>
          {draft.isEstimate && (
            <label>
              Desvio padrão
              <input
                type="number"
                min="0"
                step="any"
                value={draft.estimatedDoseStandardDeviation ?? ""}
                onChange={(e) =>
                  patch({
                    estimatedDoseStandardDeviation:
                      e.target.value === ""
                        ? undefined
                        : e.target.valueAsNumber,
                  })
                }
              />
            </label>
          )}
          <textarea
            aria-label="Nota da unidade"
            placeholder="Nota"
            value={draft.note}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </section>
        <button className="primary">Salvar unidade</button>
        {data.units?.[key] && (
          <button
            type="button"
            onClick={() => {
              toggle(!draft.isArchived);
              void save(key, {
                ...data.units![key],
                isArchived: !draft.isArchived,
              });
            }}
          >
            {draft.isArchived ? "Desarquivar" : "Arquivar"}
          </button>
        )}
      </form>
    </Sheet>
  );
}
