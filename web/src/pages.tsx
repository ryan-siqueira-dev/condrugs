import { Sprays } from "./Sprays";
import { Guides } from "./Guides";
import { useState } from "react";
import {
  Phone,
  ExternalLink,
  Star,
  ShieldCheck,
  Plus,
  Check,
} from "lucide-react";
import { SearchBox, Sheet, arrow } from "./shared";
import {
  catalog,
  doseRanges,
  display,
  tint,
  canonical,
  changeProfile,
  clean,
  routeLabel,
  phases,
  fmt,
  warnings,
  levels,
  swatches,
  type Duration,
  lookup,
} from "./substances";
import type { Journal } from "./store";
type Props = { data: Journal; commit: (next: Journal) => Promise<boolean> };
const labels: Record<string, string> = {
  common: "Comum",
  psychedelic: "Psicodélico",
  stimulant: "Estimulante",
  entactogen: "Entactógeno",
  depressant: "Depressor",
  opioid: "Opioide",
  "habit-forming": "Potencial de dependência",
  "research-chemical": "Substância experimental",
  tentative: "Classificação provisória",
  dissociative: "Dissociativo",
  benzodiazepine: "Benzodiazepínico",
  cannabinoid: "Canabinoide",
  nootropic: "Nootrópico",
  deliriant: "Delirante",
  barbiturate: "Barbitúrico",
  eugeroic: "Eugeroico",
  hallucinogen: "Alucinógeno",
  oneirogen: "Oneirógeno",
  antipsychotic: "Antipsicótico",
  antidepressant: "Antidepressivo",
  hypnotic: "Hipnótico",
};
export function Durations({ duration }: { duration?: Duration }) {
  if (!duration) return <p>Tempo de efeito desconhecido para esta via.</p>;
  const units: Record<string, string> = {
    seconds: "s",
    minutes: "min",
    hours: "h",
    days: "d",
  };
  return (
    <div className="phases">
      {(Object.keys(phases) as (keyof Duration)[]).map((k) => {
        const r = duration[k];
        if (!r || (r.min == null && r.max == null)) return null;
        return (
          <div key={k}>
            <small>{phases[k]}</small>
            <b>
              {r.min == null ? "…" : fmt(r.min)}
              {r.min !== r.max && "–" + (r.max == null ? "…" : fmt(r.max))}{" "}
              {units[r.units]}
            </b>
          </div>
        );
      })}
    </div>
  );
}
export function namesInCatalog(data: Journal) {
  return [
    ...new Set([
      ...Object.keys(data.profiles ?? {}).filter(
        (k) => data.profiles?.[k].custom,
      ),
      ...catalog.map((s) => s.name),
    ]),
  ];
}
export function matches(name: string, query: string) {
  const q = clean(query);
  return (
    !q ||
    [name, display(name), ...(lookup(name)?.commonNames ?? [])].some((n) =>
      clean(n).includes(q),
    )
  );
}
export function Profile({
  changed,
  data,
  commit,
  name,
  close,
}: { changed?: () => void; name: string; close: () => void } & Props) {
  const [label, rename] = useState(name),
    [unit, setUnit] = useState(data.profiles?.[name]?.unit ?? ""),
    [color, setColor] = useState(tint(data, name)),
    [description, describe] = useState(
      data.profiles?.[name]?.description ?? "",
    );
  const key = canonical(label),
    custom = !lookup(key);
  const moving = name !== key;
  const blocked =
    !key ||
    key === "__proto__" ||
    (moving &&
      (!custom ||
        Object.keys(data.profiles ?? {}).some(
          (n) =>
            n !== name &&
            !data.profiles?.[n].deleted &&
            clean(n) === clean(key),
        )));
  return (
    <Sheet title={name ? "Cor e unidade" : "Nova substância"} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (blocked) return;
          if (
            moving &&
            name &&
            !confirm("Renomear também nos registros e unidades vinculados?")
          )
            return;
          const next = moving && name ? changeProfile(data, name, key) : data;
          if (
            await commit({
              ...next,
              profiles: {
                ...next.profiles,
                [key]: { color, unit: unit.trim(), custom, description },
              },
            })
          ) {
            close();
            if (moving) changed?.();
          }
        }}
      >
        <section>
          <label>
            Nome
            <input
              aria-label="Nome personalizado"
              required
              disabled={!!name && !!lookup(name)}
              value={label}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <label>
            Unidade
            <input
              placeholder="Ex. porção"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </label>
          {custom && (
            <textarea
              placeholder="Descrição"
              value={description}
              onChange={(e) => describe(e.target.value)}
            />
          )}
        </section>
        <h3>Cor da substância</h3>
        <section className="palette">
          {swatches.map((c, i) => (
            <button
              type="button"
              key={c}
              aria-label={"Cor " + (i + 1)}
              style={{ background: c }}
              onClick={() => setColor(c)}
            >
              {color === c && <Check />}
            </button>
          ))}
        </section>
        <button disabled={blocked} className="primary">
          Salvar
        </button>
        {name && !lookup(name) && (
          <button
            type="button"
            className="red"
            onClick={async () => {
              if (
                confirm(
                  "Excluir a substância do catálogo e arquivar suas unidades? O histórico será mantido.",
                ) &&
                (await commit(changeProfile(data, name, "")))
              ) {
                close();
                changed?.();
              }
            }}
          >
            Excluir substância personalizada
          </button>
        )}
      </form>
    </Sheet>
  );
}
export function CatalogDetail({
  name,
  data,
  commit,
  close,
}: Props & { name: string; close: () => void }) {
  const s = lookup(name),
    favorite = data.favorites.includes(name);
  const [edit, set] = useState(false);
  const t = s?.tolerance;
  const texts: [string, string | undefined][] = [
    ["Resumo", s?.summary ?? data.profiles?.[name]?.description],
    ["Efeitos", s?.effectsSummary],
    ["Riscos", s?.generalRisks],
    ["Longo prazo", s?.longtermRisks],
    ["Toxicidade", s?.toxicities?.join(" ")],
    ["Potencial de dependência", s?.addictionPotential],
  ];
  return (
    <Sheet title="Substância" close={close}>
      <h1>{display(name)}</h1>
      {s && (
        <small>{s.categories.map((c) => labels[c] ?? c).join(" · ")}</small>
      )}
      <p>
        {[...new Set([name, ...(s?.commonNames ?? [])])]
          .filter((x) => x !== display(name))
          .join(", ")}
      </p>
      <section>
        <button
          className="row link"
          onClick={() =>
            commit({
              ...data,
              favorites: favorite
                ? data.favorites.filter((n) => n !== name)
                : [...data.favorites, name],
            })
          }
        >
          <Star fill={favorite ? "currentColor" : "none"} />
          {favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        </button>
        <button className="row link" onClick={() => set(true)}>
          <span className="strip" style={{ background: tint(data, name) }} />
          Cor e unidade {arrow}
        </button>
      </section>
      {edit && (
        <Profile
          data={data}
          commit={commit}
          name={name}
          changed={close}
          close={() => set(false)}
        />
      )}
      <h2>Tempo de efeito</h2>
      {s?.roas.length ? (
        s.roas.map((r) => (
          <section key={r.name} className="info">
            <b>{routeLabel(r.name)}</b>
            <Durations duration={r.duration} />
            {r.dose && doseRanges(r.dose).length > 0 && (
              <details>
                <summary>Faixas do catálogo · {r.dose.units}</summary>
                {doseRanges(r.dose).map((d) => (
                  <div className="row" key={d.label}>
                    {d.label}
                    <small>
                      {d.min == null
                        ? "< " + fmt(d.max!)
                        : d.max == null
                          ? "≥ " + fmt(d.min)
                          : fmt(d.min) + " – < " + fmt(d.max)}{" "}
                      {r.dose?.units}
                    </small>
                  </div>
                ))}
              </details>
            )}
          </section>
        ))
      ) : (
        <p>Sem duração cadastrada.</p>
      )}
      <p>
        Intervalos estimados. Os dados e textos originais em inglês vêm do
        catálogo arquivado e podem estar desatualizados.
      </p>
      <h2>Interações</h2>
      {levels.map(
        (k) =>
          !!s?.interactions?.[k]?.length && (
            <section className="info" key={k}>
              <b>{warnings[k]}</b>
              <p>{s.interactions[k].join(", ")}</p>
            </section>
          ),
      )}
      <p>
        A lista é incompleta. Ausência de alerta não significa que uma
        combinação seja segura.
      </p>
      {t && (
        <>
          <h2>Tolerância</h2>
          <section className="info">
            {t.full && <p>Desenvolvimento · {t.full}</p>}
            {t.half && <p>Metade · {t.half}</p>}
            {t.zero && <p>Retorno à referência · {t.zero}</p>}
            {!!s?.crossTolerances?.length && (
              <p>Cruzada · {s.crossTolerances.join(", ")}</p>
            )}
          </section>
        </>
      )}
      {texts.map(
        ([label, body]) =>
          body && (
            <section key={label} className="info">
              <b>{label}</b>
              <p>{body}</p>
            </section>
          ),
      )}
      {s?.url && (
        <a className="row" href={s.url} target="_blank" rel="noreferrer">
          Abrir na PsychonautWiki <ExternalLink size={17} />
        </a>
      )}
    </Sheet>
  );
}
export function Substances({ data, commit }: Props) {
  const [q, search] = useState(""),
    [category, setCategory] = useState(""),
    [favorites, filter] = useState(false),
    [item, show] = useState<string>(),
    [adding, add] = useState(false);
  const found = namesInCatalog(data).filter(
    (n) =>
      matches(n, q) &&
      (!category || lookup(n)?.categories.includes(category)) &&
      (!favorites || data.favorites.includes(n)),
  );
  return (
    <>
      <div className="tools">
        <h1>Substâncias</h1>
        <button
          aria-label="Filtrar favoritos"
          aria-pressed={favorites}
          onClick={() => filter(!favorites)}
        >
          <Star fill={favorites ? "currentColor" : "none"} />
        </button>
        <button aria-label="Nova substância" onClick={() => add(true)}>
          <Plus />
        </button>
      </div>
      <SearchBox value={q} set={search} placeholder="Nome ou sinônimo" />
      <div className="tools">
        <select
          aria-label="Categoria"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">Todas as categorias</option>
          {Object.entries(labels)
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
        </select>
        <small>{found.length} resultados</small>
      </div>
      <section>
        {found.map((n) => (
          <button className="row" key={n} onClick={() => show(n)}>
            <span className="strip" style={{ background: tint(data, n) }} />
            <span className="grow">
              {display(n)}
              <small>
                {lookup(n)
                  ?.categories.map((c) => labels[c] ?? c)
                  .join(", ") || "Personalizado"}
              </small>
            </span>
            {data.favorites.includes(n) && <Star size={16} />} {arrow}
          </button>
        ))}
      </section>
      {item && (
        <CatalogDetail
          name={item}
          data={data}
          commit={commit}
          close={() => show(undefined)}
        />
      )}
      {adding && (
        <Profile name="" data={data} commit={commit} close={() => add(false)} />
      )}
    </>
  );
}
export function Safety(props: Props) {
  return (
    <>
      <h1>Segurança</h1>
      <h2>Ajuda no Brasil</h2>
      <section>
        <a className="row red" href="tel:192">
          <Phone />
          SAMU <b>192</b>
        </a>
        <a className="row" href="tel:08007226001">
          <Phone />
          Disque-Intoxicação <b>0800 722 6001</b>
        </a>
      </section>
      <p>
        Em uma emergência, ligue para o SAMU. Para orientação sobre suspeita de
        intoxicação, ligue para o Disque-Intoxicação.
      </p>
      <h2>Redução de danos</h2>
      <section>
        <div className="info">
          <ShieldCheck />
          <h3>Planeje como pedir ajuda</h3>
          <p>
            Deixe seu endereço e um contato de confiança acessíveis. Em caso de
            emergência, informe o local e siga as orientações do atendimento.
          </p>
          <h3>Tenha as informações à mão</h3>
          <p>
            Se souber, informe à equipe o que foi consumido, a quantidade e o
            horário. Não adie a ligação para preencher o diário.
          </p>
          <h3>Limites do diário</h3>
          <p>
            Os gráficos mostram seus registros. Eles não avaliam riscos,
            interações ou segurança para dirigir.
          </p>
        </div>
      </section>
      <Sprays {...props} />
      <Guides /> <h3>Fontes oficiais</h3>
      <section>
        <a
          className="row"
          target="_blank"
          rel="noreferrer"
          href="https://www.gov.br/saude/pt-br/composicao/saes/samu-192"
        >
          Ministério da Saúde <ExternalLink size={16} />
        </a>
        <a
          className="row"
          target="_blank"
          rel="noreferrer"
          href="https://www.gov.br/anvisa/pt-br/assuntos/agrotoxicos/disque-intoxicacao"
        >
          Anvisa <ExternalLink size={16} />
        </a>
      </section>
    </>
  );
}
