import { useState } from "react";
import { Sheet, arrow } from "./shared";
import guides from "./guides.json";
export function Guides() {
  const [page, show] = useState<(typeof guides)[number]>();
  return (
    <>
      <h2>Biblioteca do Journal</h2>
      <p>
        Textos históricos em inglês da versão iOS. O conteúdo e os links podem
        estar desatualizados. Não use o arquivo para decidir doses ou
        tratamentos.
      </p>
      <section>
        {guides.map((g) => (
          <button key={g.id} className="row" onClick={() => show(g)}>
            <span className="grow">{g.title}</span>
            {arrow}
          </button>
        ))}
      </section>
      {page && (
        <Sheet title={page.title} close={() => show(undefined)}>
          <p>Arquivo iOS 11.11 · PsychonautWiki Journal · GPL v3</p>
          {page.sections.map((s, i) => (
            <section key={i} className="info" lang="en">
              <b>{s.heading}</b>
              {s.items.map((item, j) =>
                "url" in item && item.url ? (
                  <a key={j} href={item.url} rel="noreferrer" target="_blank">
                    {item.text} ↗
                  </a>
                ) : (
                  <p style={{ whiteSpace: "pre-line" }} key={j}>
                    {item.text}
                  </p>
                ),
              )}
            </section>
          ))}
        </Sheet>
      )}
    </>
  );
}
