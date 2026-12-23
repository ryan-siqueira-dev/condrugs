import { useState } from "react";
import { Phone, ExternalLink, Star, ShieldCheck } from "lucide-react";

import { clean, SearchBox, Sheet, Dots, arrow } from "./shared";
import catalog from "./catalog.json";
import type { Journal } from "./store";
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
export function Substances({
  data,
  commit,
}: {
  data: Journal;
  commit: (d: Journal) => Promise<boolean>;
}) {
  const [q, search] = useState(""),
    [category, setCategory] = useState(""),
    [favorites, filter] = useState(false);
  const [item, show] = useState<(typeof catalog)[number]>();
  const found = catalog.filter(
    (s) =>
      [s.name, ...s.aliases].some((n) => clean(n).includes(clean(q.trim()))) &&
      (!category || s.categories.includes(category)) &&
      (!favorites || data.favorites.includes(s.name)),
  );
  const favorite = item && data.favorites.includes(item.name);
  return (
    <>
      <div className="tools">
        <h1>Substâncias</h1>
        <button
          aria-pressed={favorites}
          aria-label="Filtrar favoritos"
          onClick={() => filter(!favorites)}
        >
          <Star fill={favorites ? "currentColor" : "none"} />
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
            .map(([v, k]) => (
              <option value={v} key={v}>
                {k}
              </option>
            ))}
        </select>
        <small>{found.length} resultados</small>
      </div>
      <section>
        {found.map((s) => (
          <button key={s.name} className="row" onClick={() => show(s)}>
            <Dots list={[s.name]} />
            <span className="grow">
              {s.name}
              <small>
                {s.categories.map((k) => labels[k] ?? k).join(" · ")}
              </small>
            </span>
            {data.favorites.includes(s.name) && (
              <Star size={16} fill="currentColor" />
            )}
            {arrow}
          </button>
        ))}
      </section>
      {item && (
        <Sheet title="Substância" close={() => show(undefined)}>
          <h1>{item.name}</h1>
          <section>
            <div className="info">
              <b>Categorias</b>
              <p>
                {item.categories.map((k) => labels[k] ?? k).join(", ") ||
                  "Sem classificação"}
              </p>
              {!!item.aliases.length && (
                <>
                  <b>Outros nomes</b>
                  <p>{item.aliases.join(", ")}</p>
                </>
              )}
            </div>
            <button
              className="row link"
              onClick={() =>
                commit({
                  ...data,
                  favorites: favorite
                    ? data.favorites.filter((n) => n !== item.name)
                    : [...data.favorites, item.name],
                })
              }
            >
              <Star fill={favorite ? "currentColor" : "none"} />
              {favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
            </button>
            <a className="row" href={item.url} target="_blank" rel="noreferrer">
              Abrir na PsychonautWiki <ExternalLink size={17} />
            </a>
          </section>
          <p>
            Catálogo da versão arquivada. As informações podem estar
            desatualizadas.
          </p>
        </Sheet>
      )}
    </>
  );
}
export function Safety() {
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
      <h3>Fontes oficiais</h3>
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
