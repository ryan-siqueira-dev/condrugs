import { Extras } from "./Extras";
import {
  Suspense,
  lazy,
  useState,
  useEffect,
  useRef,
  useCallback,
  type FormEvent,
} from "react";
import { createRoot } from "react-dom/client";
import { useRegisterSW } from "virtual:pwa-register/react";
import {
  BookOpen,
  ChartColumn,
  Pill,
  BriefcaseMedical,
  Settings,
  LockKeyhole,
  Download,
  Upload,
  RefreshCw,
  SunMoon,
  Smartphone,
  Search,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  decodeBackup,
  hasLocal,
  merge,
  resume,
  SessionExpired,
  unlock,
  type Journal,
  type JournalStore,
} from "./store";
import { Diary } from "./diary";
import { Safety, Substances } from "./pages";
import { Sheet, local } from "./shared";
import "./style.css";
const Stats = lazy(() => import("./Stats"));
type Session = Awaited<ReturnType<typeof unlock>>;
type Props = {
  data: Journal;
  store: JournalStore;
  status: string;
  lock: () => void;
  commit: (data: Journal) => Promise<boolean>;
};
function lockDelay() {
  const v = localStorage.getItem("journal-timeout");
  return v !== null && ["0", "5", "10", "30", "60"].includes(v) ? Number(v) : 5;
}
function lockText(minutes: number) {
  return minutes ? "após " + minutes + " min sem uso" : "ao sair do aplicativo";
}
function Preferences({
  data,
  store,
  lock,
  commit,
  status,
  minutes,
  changeDelay,
}: Props & { minutes: number; changeDelay: (n: number) => void }) {
  const [file, setFile] = useState<File>(),
    [message, setMessage] = useState("");
  const taps = useRef<number[]>([]);
  function toggleEye() {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1000), now];
    if (taps.current.length >= 3) {
      taps.current = [];
      void commit({
        ...data,
        settings: { ...data.settings, detailed: !data.settings?.detailed },
      });
    }
  }
  const input = useRef<HTMLInputElement>(null);
  async function backup() {
    try {
      const sealed = await store.backup(data);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(sealed)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "journal-" + local().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setMessage("Erro ao exportar o diário.");
    }
  }
  async function restore(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      if (!file || file.size > 32 * 1024 * 1024) throw Error();
      const password = String(new FormData(e.currentTarget).get("password"));
      const next = merge(data, await decodeBackup(await file.text(), password));
      if (await commit(next))
        setMessage(
          "Experiências adicionadas: " +
            (next.experiences.length - data.experiences.length),
        );
    } catch {
      setMessage("Arquivo inválido, maior que 32 MB ou senha incorreta.");
    }
    setFile(undefined);
  }
  return (
    <>
      <div className="tools">
        <h1>Ajustes</h1>
        <button
          className="round"
          aria-label="Modo detalhado"
          aria-pressed={!!data.settings?.detailed}
          onClick={toggleEye}
        >
          {data.settings?.detailed ? <Eye /> : <EyeOff />}
        </button>
      </div>
      <h3>Linha do tempo</h3>
      <section>
        {(
          [
            ["individual", "Mostrar registros separados"],
            ["independent", "Alturas independentes"],
            ["hideDots", "Ocultar pontos de dose"],
            ["hideInfo", "Ocultar fichas na experiência"],
            ["hideTolerance", "Ocultar tolerância na experiência"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="checkbox"
              checked={data.settings?.[k] ?? false}
              onChange={(e) =>
                commit({
                  ...data,
                  settings: { ...data.settings, [k]: e.target.checked },
                })
              }
            />
          </label>
        ))}
      </section>
      <h3>Conta e privacidade</h3>
      <section>
        <button className="row link" onClick={lock}>
          <LockKeyhole />
          Bloquear diário
        </button>
        <label>
          Bloqueio temporário
          <select
            aria-label="Bloqueio temporário"
            value={minutes}
            onChange={(e) => changeDelay(+e.target.value)}
          >
            {[0, 5, 10, 30, 60].map((v) => (
              <option key={v} value={v}>
                {v ? v + " min" : "Ao sair"}
              </option>
            ))}
          </select>
        </label>
        <label>
          <SunMoon />
          Aparência
          <select
            value={data.theme}
            onChange={(e) =>
              commit({ ...data, theme: e.target.value as Journal["theme"] })
            }
          >
            <option value="auto">Automática</option>
            <option value="light">Clara</option>
            <option value="dark">Escura</option>
          </select>
        </label>
      </section>
      <p>
        {store.remembered
          ? "Acesso salvo neste aparelho. O diário abre sem senha, inclusive offline. O temporizador só vale para sessões sem acesso salvo. Bloquear diário remove o acesso salvo deste navegador."
          : store.awaitingLogin
            ? "Para salvar o acesso, ligue o PC e conecte o Tailscale. Até lá, o diário bloqueia " +
              lockText(minutes) +
              "."
            : "Sessão temporária. O diário bloqueia " +
              lockText(minutes) +
              ". Para manter o acesso, entre com a opção de lembrar ativada."}
      </p>
      <h3>Dados</h3>
      <section>
        <div className="row">
          <RefreshCw />
          Sincronização <small>{status}</small>
        </div>
        <button className="row link" onClick={backup}>
          <Download />
          Exportar backup criptografado
        </button>
        <button className="row link" onClick={() => input.current?.click()}>
          <Upload />
          Importar backup
        </button>
        <input
          hidden
          type="file"
          accept=".json,application/json"
          ref={input}
          onChange={(e) => {
            setFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </section>
      {message && <p role="status">{message}</p>}
      <p>
        Os registros ficam criptografados neste aparelho e no PC. Conecte o
        Tailscale para sincronizar. Antes de limpar os dados do site, confira a
        sincronização e exporte um backup. Guarde sua senha em local seguro.
      </p>
      <Extras data={data} commit={commit} toggle={toggleEye} />{" "}
      <h3>Aplicativo</h3>
      <section>
        <div className="row">
          <Smartphone />
          Instalar no iPhone
        </div>
        <div className="info">
          <p>
            No Safari, toque em Compartilhar e depois em Adicionar à Tela de
            Início. Abra o app instalado com o PC ligado e o Tailscale conectado
            antes de usá-lo offline.
          </p>
        </div>
        <a className="row" href="/COPYING.txt" target="_blank" rel="noreferrer">
          Licença GPL v3
        </a>
      </section>
      <p>
        Adaptação independente do PsychonautWiki Journal de Isaak Hanimann,
        versão aberta de 2022–2024.
      </p>
      {file && (
        <Sheet title="Importar backup" close={() => setFile(undefined)}>
          <form onSubmit={restore}>
            <p>
              Apenas experiências novas serão adicionadas. Edições e exclusões
              locais serão mantidas.
            </p>
            <section>
              <label>
                Senha
                <input
                  name="password"
                  type="password"
                  placeholder="Senha do backup"
                />
              </label>
            </section>
            <p>
              Para JSON do iOS ou da primeira versão web, deixe a senha em
              branco.
            </p>
            <button className="primary">Importar</button>
          </form>
        </Sheet>
      )}
    </>
  );
}
const tabs = [
  ["Estatísticas", ChartColumn],
  ["Diário", BookOpen],
  ["Substâncias", Pill],
  ["Segurança", BriefcaseMedical],
  ["Ajustes", Settings],
] as const;
function App({ session, lock }: { session: Session; lock: () => void }) {
  const [minutes, delay] = useState(lockDelay);
  const [searching, search] = useState(false);
  const [tab, change] = useState(1),
    [data, set] = useState(session.data);
  const saving = useRef(false);
  const [status, report] = useState("Conectando…");
  const [generation, refresh] = useState(0);
  const running = useRef(false);
  const [remembered, setRemembered] = useState(session.store.remembered);
  useEffect(() => {
    let active = true;
    async function sync() {
      if (
        !active ||
        saving.current ||
        running.current ||
        document.hidden ||
        document.querySelector("dialog[open]")
      )
        return;
      if (!navigator.onLine) {
        report("Offline · salvo neste aparelho");
        return;
      }
      running.current = true;
      try {
        const updated = await session.store.sync();
        if (active && !saving.current) {
          set(updated);
          report("Sincronizado");
        }
      } catch (err) {
        if (active && err instanceof SessionExpired) return lock();
        if (active)
          report(
            err instanceof Error &&
              /^(O diário|Servidor vazio|Diário acima)/.test(err.message)
              ? err.message
              : "Sem sincronizar · salvo neste aparelho",
          );
      } finally {
        if (active) setRemembered(session.store.remembered);
        running.current = false;
      }
    }
    const initial = setTimeout(sync, 100);
    const timer = setInterval(sync, 10000);
    const events = [
      "online",
      "offline",
      "pageshow",
      "focus",
      "journal-sheet-closed",
    ];
    for (const name of events) window.addEventListener(name, sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      clearTimeout(initial);
      clearInterval(timer);
      for (const name of events) window.removeEventListener(name, sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [session, generation, lock]);
  async function commit(next: Journal) {
    if (saving.current) return false;
    saving.current = true;
    try {
      await session.store.save(next);
      set(next);
      report("Salvo neste aparelho");
      refresh((n) => n + 1);
      return true;
    } catch (err) {
      alert(
        err instanceof Error && err.message.startsWith("O diário")
          ? err.message
          : "Não foi possível salvar. Confira o espaço disponível.",
      );
      return false;
    } finally {
      saving.current = false;
    }
  }
  useEffect(() => {
    document.documentElement.dataset.theme = data.theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [data.theme]);
  useEffect(() => {
    if (remembered) {
      const channel = new BroadcastChannel("journal-lock");
      let active = true;
      const check = async () => {
        if (!document.hidden && !(await session.store.isCurrent()) && active)
          lock();
      };
      channel.onmessage = async () => {
        if (!(await session.store.isCurrent()) && active) lock();
      };
      document.addEventListener("visibilitychange", check);
      window.addEventListener("pageshow", check);
      return () => {
        active = false;
        channel.close();
        document.removeEventListener("visibilitychange", check);
        window.removeEventListener("pageshow", check);
      };
    }
    if (!minutes) {
      const hide = () => {
        if (document.hidden) lock();
      };
      document.addEventListener("visibilitychange", hide);
      window.addEventListener("pagehide", lock);
      return () => {
        document.removeEventListener("visibilitychange", hide);
        window.removeEventListener("pagehide", lock);
      };
    }
    let last = Date.now();
    function activity() {
      if (Date.now() - last >= minutes * 60000) lock();
      else last = Date.now();
    }
    function check() {
      if (Date.now() - last >= minutes * 60000) lock();
    }
    const timer = setInterval(check, 1000);
    const events = ["pointerdown", "keydown", "scroll", "input"];
    for (const e of events) window.addEventListener(e, activity, true);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, activity, true);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [lock, session, remembered, minutes]);
  useEffect(() => {
    if (!data.settings?.detailed && (tab === 2 || tab === 3)) change(1);
  }, [data.settings?.detailed, tab]);
  const props = { status, data, commit, store: session.store, lock };
  return (
    <div className="app">
      <nav>
        <strong>
          <img src="/192.png" width="39" alt="" />
          Journal
        </strong>
        <div className="tab-glass">
          {tabs.map(
            ([name, Icon], i) =>
              ((i !== 2 && i !== 3) || data.settings?.detailed) && (
                <button
                  aria-current={tab === i ? "page" : undefined}
                  key={name}
                  onClick={() => {
                    search(false);
                    change(i);
                    window.scrollTo(0, 0);
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ),
          )}
        </div>
        <button
          className="search-tab"
          aria-label="Buscar"
          aria-pressed={searching}
          onClick={() => {
            change(1);
            search(!searching);
            window.scrollTo(0, 0);
          }}
        >
          <Search />
          <span>Buscar</span>
        </button>
        <button className="lock" onClick={lock}>
          <LockKeyhole />
          Bloquear
        </button>
      </nav>
      <main key={tab} className={"tab-" + tab}>
        <small className="sync-status" aria-live="polite">
          {status}
        </small>
        {session.store.awaitingLogin && (
          <p role="status">
            Mantenha o diário aberto até sincronizar para salvar o login.
          </p>
        )}
        {data.experiences.some((e) => e.title.startsWith("Revisar · ")) && (
          <p>
            Há versões diferentes da mesma experiência. Confira as cópias
            marcadas com “Revisar” no diário.
          </p>
        )}
        {
          [
            <Suspense fallback={<p>Carregando…</p>}>
              <Stats {...props} />
            </Suspense>,
            <Diary
              {...props}
              searching={searching}
              endSearch={() => search(false)}
            />,
            <Substances {...props} />,
            <Safety {...props} />,
            <Preferences
              {...props}
              minutes={minutes}
              changeDelay={(n) => {
                localStorage.setItem("journal-timeout", String(n));
                delay(n);
              }}
            />,
          ][tab]
        }
      </main>
    </div>
  );
}
function Login({ enter }: { enter: (s: Session) => void }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [remember, setRemember] = useState(true),
    [offline, setOffline] = useState(!navigator.onLine),
    [exists, setExists] = useState(false);
  useEffect(() => {
    hasLocal()
      .then(setExists)
      .catch(() => setError("O armazenamento do navegador está indisponível."));
    function update() {
      setOffline(!navigator.onLine);
    }
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      enter(
        await unlock(
          String(fields.get("email") || ""),
          String(fields.get("password")),
          remember,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao acessar o diário.");
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <form onSubmit={login}>
        <img width="92" src="/192.png" alt="" />
        <h1>Journal</h1>
        <p>PsychonautWiki</p>
        <section>
          {!offline && (
            <label>
              E-mail
              <input
                autoComplete="username"
                type="email"
                name="email"
                required
                placeholder="Seu e-mail"
              />
            </label>
          )}
          <label>
            Senha
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              placeholder="Sua senha"
            />
          </label>
          {(!offline || exists) && (
            <label className="remember">
              Manter conectado neste aparelho
              <input
                type="checkbox"
                checked={remember}
                disabled={busy}
                onChange={(e) => setRemember(e.target.checked)}
                aria-describedby="login-note"
              />
            </label>
          )}
        </section>
        {(!offline || exists) && (
          <small id="login-note">
            {remember
              ? "Após sincronizar, quem usar este aparelho desbloqueado poderá abrir o diário sem senha, inclusive offline."
              : "O diário pedirá a senha ao reabrir ou " +
                lockText(lockDelay()) +
                "."}
          </small>
        )}
        <button className="primary" disabled={busy || (offline && !exists)}>
          {busy ? "Desbloqueando…" : offline ? "Desbloquear offline" : "Entrar"}
        </button>
        {error && (
          <p className="red" role="alert">
            {error}
          </p>
        )}
        <p className="caption">
          <LockKeyhole size={16} />
          {offline && !exists
            ? "Conecte-se para o primeiro acesso."
            : "Diário privado · Dados criptografados"}
        </p>
      </form>
    </div>
  );
}
function Root() {
  const [session, set] = useState<Session>();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void resume()
      .then(set)
      .catch(() => set(undefined))
      .finally(() => setLoading(false));
  }, []);
  const {
    needRefresh: [refresh],
    updateServiceWorker,
  } = useRegisterSW();
  const lock = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    set(undefined);
    try {
      await session.store.close();
      if (session.store.remembered) {
        const channel = new BroadcastChannel("journal-lock");
        channel.postMessage("locked");
        channel.close();
      }
    } catch {
      alert(
        "Não foi possível remover o acesso salvo. Confira os dados do site neste navegador.",
      );
    } finally {
      setLoading(false);
    }
  }, [session]);
  return (
    <>
      {loading ? (
        <div className="login" role="status" aria-label="Carregando o diário">
          <img width="92" src="/192.png" alt="Journal" />
        </div>
      ) : session ? (
        <App session={session} lock={lock} />
      ) : (
        <Login enter={set} />
      )}
      {refresh && (
        <button
          className="refresh"
          onClick={() => {
            if (
              confirm(
                "Atualizar o aplicativo? Alterações não salvas serão descartadas.",
              )
            )
              void updateServiceWorker(true);
          }}
        >
          Atualização disponível · Atualizar
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
