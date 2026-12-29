import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Palette,
  Scale,
  Share,
  HeartPulse,
  BookOpen,
  ShieldCheck,
  HelpCircle,
  Info,
} from "lucide-react";
import { Sheet, arrow, SearchBox } from "./shared";
import { Profile, namesInCatalog, matches } from "./pages";
import { Units } from "./Units";
import { display, tint } from "./substances";
import type { Props } from "./Entry";
const links = [
  ["PsychonautWiki", "https://psychonautwiki.org/wiki/PsychonautWiki_Journal"],
  [
    "App Store",
    "https://apps.apple.com/br/app/psychonautwiki-journal/id1582059415",
  ],
  [
    "Google Play",
    "https://play.google.com/store/apps/details?id=com.isaakhanimann.journal",
  ],
];
function ShareApp() {
  const [index, set] = useState(0),
    [status, report] = useState("");
  const [title, url] = links[index];
  return (
    <>
      <div className="segmented">
        {links.map(([label], i) => (
          <button
            key={label}
            aria-pressed={i === index}
            onClick={() => {
              set(i);
              report("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="qr">
        <QRCodeSVG value={url} size={224} marginSize={4} />
      </section>
      <p>
        O código abre a página pública do projeto original. Nenhum registro ou
        endereço privado é compartilhado.
      </p>
      <a href={url} target="_blank" rel="noreferrer">
        {title} ↗
      </a>
      <button
        className="primary"
        onClick={async () => {
          try {
            if (navigator.share) await navigator.share({ title, url });
            else {
              await navigator.clipboard.writeText(url);
              report("Link copiado");
            }
          } catch (e) {
            if ((e as Error).name !== "AbortError")
              report("Abra o link acima para compartilhar.");
          }
        }}
      >
        {typeof navigator.share === "function"
          ? "Compartilhar link"
          : "Copiar link"}
      </button>
      <p role="status">{status}</p>
    </>
  );
}
const questions = [
  [
    "Por que o artigo e o catálogo diferem?",
    "O catálogo é uma cópia offline de campos estruturados. Nem todo texto dos artigos aparece nesses campos.",
  ],
  [
    "Quando aparecem alertas?",
    "Ao finalizar um registro próprio, o diário compara as substâncias da experiência e os registros próprios das 48 horas anteriores. A janela é um filtro do diário. A ausência de aviso não indica segurança.",
  ],
  [
    "Posso editar o catálogo?",
    "Em Substâncias, crie uma entrada pessoal com nome, unidade e descrição. A edição local não modifica a wiki.",
  ],
  [
    "Quando os dados são atualizados?",
    "A cópia do catálogo só muda quando uma nova versão do aplicativo inclui outros dados.",
  ],
  [
    "Como ler o gráfico?",
    "As curvas usam as fases disponíveis para cada via. Toque no gráfico para inspecionar um horário. Trechos tracejados indicam incerteza.",
  ],
  [
    "Como separar registros repetidos?",
    "Em Ajustes, ative Mostrar registros separados. A altura do gráfico é relativa e não mede concentração.",
  ],
  [
    "Como recuperar o diário?",
    "Em Ajustes, importe um backup com a senha da exportação. Arquivos JSON do iOS dispensam essa senha. O diário preserva as edições locais.",
  ],
  [
    "Como usar sem internet?",
    "Entre com conexão e aguarde a sincronização. Use o mesmo navegador ou o mesmo ícone instalado. Exporte um backup antes de limpar os dados.",
  ],
];
export function Welcome({
  done,
  toggle,
}: {
  done: () => void;
  toggle?: () => void;
}) {
  return (
    <div className="welcome">
      <button aria-label="Journal" onClick={toggle}>
        <img width="106" alt="" src="/192.png" />
      </button>
      <h1>
        Boas-vindas ao <span>PsychonautWiki Journal</span>
      </h1>
      {(
        [
          [
            ShieldCheck,
            "Limites do diário",
            "Os registros e as curvas são estimativas e não avaliam sua segurança.",
          ],
          [
            BookOpen,
            "Fontes externas",
            "O catálogo pode estar incompleto ou desatualizado. Confira as fontes originais.",
          ],
          [
            HeartPulse,
            "Decisões de saúde",
            "O diário não substitui orientação profissional.",
          ],
        ] as const
      ).map(([Icon, title, body]) => (
        <div key={title} className="row">
          <Icon size={30} />
          <div>
            <b>{title}</b>
            <small>{body}</small>
          </div>
        </div>
      ))}
      <p>
        O diário salva uma cópia criptografada no aparelho e sincroniza com seu
        servidor privado.
      </p>
      <button className="primary" onClick={done}>
        Entendi
      </button>
    </div>
  );
}
const menu = [
  ["Editar cores", Palette],
  ["Unidades personalizadas", Scale],
  ["Perguntas frequentes", HelpCircle],
  ["Compartilhar aplicativo", Share],
  ["Boas-vindas", Info],
] as const;
export function Extras({
  data,
  commit,
  toggle,
}: Props & { toggle: () => void }) {
  const [page, set] = useState(-1),
    [query, search] = useState(""),
    [name, edit] = useState("");
  function close() {
    set(-1);
    search("");
    edit("");
  }
  return (
    <>
      <h3>Personalização e ajuda</h3>
      <section>
        {menu.map(([label, Icon], i) => (
          <button key={label} className="row" onClick={() => set(i)}>
            <Icon size={21} />
            <span className="grow">{label}</span>
            {arrow}
          </button>
        ))}
      </section>
      {page === 1 ? (
        <Units data={data} commit={commit} close={close} />
      ) : (
        page >= 0 && (
          <Sheet title={menu[page][0]} close={close}>
            {page === 0 && (
              <>
                <SearchBox value={query} set={search} />
                <section>
                  {namesInCatalog(data)
                    .filter((n) => matches(n, query))
                    .map((n) => (
                      <button className="row" key={n} onClick={() => edit(n)}>
                        <span
                          className="strip"
                          style={{ background: tint(data, n) }}
                        />
                        <span className="grow">{display(n)}</span>
                        {arrow}
                      </button>
                    ))}
                </section>
                {name && (
                  <Profile
                    data={data}
                    commit={commit}
                    name={name}
                    close={() => edit("")}
                  />
                )}
              </>
            )}
            {page === 2 && (
              <section>
                {questions.map(([q, a]) => (
                  <details className="info" key={q}>
                    <summary>{q}</summary>
                    <p>{a}</p>
                  </details>
                ))}
              </section>
            )}
            {page === 3 && <ShareApp />}
            {page === 4 && <Welcome done={close} toggle={toggle} />}
          </Sheet>
        )
      )}
    </>
  );
}
