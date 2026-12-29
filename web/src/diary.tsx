import "./diary-activity.css";
import { ExperienceBands } from "./Tolerance";
import { CatalogDetail } from "./pages";
import { Welcome } from "./Extras";
import { Location } from "./Location";
import { useEffect, useState, useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  Plus,
  Star,
  Trash2,
  BookOpen,
  Pencil,
  Clock3,
  MessageSquareText,
  ChevronRight,
} from "lucide-react";
import type { Experience, Intake } from "./store";
import { date, local, latest, Sheet, SearchBox, arrow } from "./shared";
import { Entry, type Props } from "./Entry";
import { Timeline, useMinute } from "./Timeline";
import {
  display,
  tint,
  canonical,
  routeLabel,
  totals,
  parseAmount,
  describe,
  info,
  dots,
  interactions,
  warnings,
  clean,
  lookup,
} from "./substances";

function Strength({ level }: { level?: number }) {
  if (level == null) return null;
  return (
    <span className="strength" aria-label={"Classificação em pontos " + level}>
      {Array.from({ length: Math.min(12, Math.max(4, level)) }, (_, i) => (
        <i key={i} className={i < level ? "filled" : ""} />
      ))}
      {level > 12 ? "+" + (level - 12) : ""}
    </span>
  );
}
function elapsed(ms: number) {
  const min = Math.max(0, Math.floor(Math.abs(ms) / 60000));
  return min >= 1440
    ? Math.floor(min / 1440) + " d " + Math.floor((min % 1440) / 60) + " h"
    : min >= 60
      ? Math.floor(min / 60) + " h " + (min % 60) + " min"
      : min + " min";
}
const relative = (time: string, now: number) =>
  Date.parse(time) > now
    ? "em " + elapsed(Date.parse(time) - now)
    : "há " + elapsed(now - Date.parse(time));
function clock(time: string) {
  return new Date(time).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function Editor({
  item,
  save,
  close,
}: {
  item: Experience;
  save: (e: Experience) => Promise<boolean>;
  close: () => void;
}) {
  const [draft, set] = useState(item);

  const events = draft.events ?? [];
  function add(kind: "note" | "rating", overall = false) {
    const age = Date.now() - Date.parse(latest(draft));
    set({
      ...draft,
      events: [
        ...events,
        {
          id: crypto.randomUUID(),
          time: overall
            ? ""
            : age >= 0 && age < 12 * 3600000
              ? local()
              : latest(draft).slice(0, 16),
          kind,
          text: kind === "rating" ? "+" : "",
        },
      ],
    });
  }
  return (
    <Sheet title="Editar experiência" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save(draft)) close();
        }}
      >
        <section>
          <label>
            Título
            <input
              placeholder="Usar a data"
              value={draft.title}
              onChange={(e) => set({ ...draft, title: e.target.value })}
            />
          </label>
          <textarea
            rows={4}
            placeholder="Notas da experiência"
            value={draft.notes}
            onChange={(e) => set({ ...draft, notes: e.target.value })}
          />
        </section>
        <h3>Localização opcional</h3>
        <Location
          place={draft}
          onChange={(p) => set((prev) => ({ ...prev, ...p }))}
        />
        <h3>Notas e avaliações com horário</h3>
        {events.map((n) => {
          const patch = (change: Partial<typeof n>) =>
            set({
              ...draft,
              events: events.map((x) => (x === n ? { ...n, ...change } : x)),
            });
          return (
            <section key={n.id}>
              {n.kind === "rating" && (
                <label>
                  Avaliação geral
                  <input
                    type="checkbox"
                    checked={!n.time}
                    disabled={
                      !!n.time &&
                      events.some((ev) => ev.kind === "rating" && !ev.time)
                    }
                    onChange={(e) =>
                      patch({
                        time: e.target.checked
                          ? ""
                          : latest(draft).slice(0, 16),
                      })
                    }
                  />
                </label>
              )}
              {(n.time || n.kind === "note") && (
                <label>
                  Horário
                  <input
                    required
                    type="datetime-local"
                    value={n.time.slice(0, 16)}
                    onChange={(e) => patch({ time: e.target.value })}
                  />
                </label>
              )}
              {n.kind === "note" && (
                <label>
                  Cor da nota
                  <input
                    type="color"
                    value={n.color ?? "#007aff"}
                    onChange={(e) => patch({ color: e.target.value })}
                  />
                </label>
              )}
              {n.kind === "note" ? (
                <textarea
                  required
                  placeholder="Nota com horário"
                  value={n.text}
                  onChange={(e) => patch({ text: e.target.value })}
                />
              ) : (
                <label>
                  Avaliação
                  <select
                    aria-label="Avaliação"
                    value={n.text}
                    onChange={(e) => patch({ text: e.target.value })}
                  >
                    {[
                      ...new Set(["−", "±", "+", "++", "+++", "++++", n.text]),
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              )}
              {n.kind === "rating" && (
                <p>
                  {new Map([
                    ["−", "Sem efeito observado"],
                    ["±", "Percepção incerta"],
                    ["+", "Efeito perceptível"],
                    ["++", "Efeito claramente identificável"],
                    ["+++", "Experiência dominante"],
                    [
                      "++++",
                      "Experiência excepcional, fora da escala de intensidade",
                    ],
                  ]).get(n.text)}
                </p>
              )}
              {n.time && (
                <label>
                  Exibir no gráfico
                  <input
                    type="checkbox"
                    checked={n.visible !== false}
                    onChange={(e) => patch({ visible: e.target.checked })}
                  />
                </label>
              )}
              <button
                type="button"
                className="red row"
                onClick={() =>
                  set({ ...draft, events: events.filter((x) => x !== n) })
                }
              >
                Remover
              </button>
            </section>
          );
        })}
        <button type="button" onClick={() => add("note")}>
          <Plus size={20} /> Nota com horário
        </button>
        <button type="button" onClick={() => add("rating")}>
          <Plus size={20} /> Avaliação
        </button>
        {!events.some((ev) => ev.kind === "rating" && !ev.time) && (
          <button type="button" onClick={() => add("rating", true)}>
            <Plus size={20} /> Avaliação geral
          </button>
        )}
        <button className="primary">Salvar experiência</button>
      </form>
    </Sheet>
  );
}
function Calendar({
  data,
  setDay,
  day,
}: {
  data: Props["data"];
  day: string;
  setDay: (day: string) => void;
}) {
  const [month, set] = useState(
    () => new Date((day || local().slice(0, 10)).slice(0, 7) + "-01T12:00"),
  );
  const days = new Map<string, Set<string>>();
  for (const e of data.experiences)
    for (const r of e.records) {
      const day = r.time.slice(0, 10);
      if (!days.has(day)) days.set(day, new Set());
      days.get(day)!.add(tint(data, r.substance));
    }
  const current = month.getMonth();
  const move = (delta: number) =>
    set(new Date(month.getFullYear(), current + delta, 1, 12));
  return (
    <Sheet title="Calendário" close={() => setDay(day)}>
      <div className="tools">
        <button aria-label="Mês anterior" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <b>
          {month.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric",
          })}
        </b>
        <button aria-label="Próximo mês" onClick={() => move(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="calendar">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((s, i) => (
          <small key={i}>{s}</small>
        ))}
        {Array.from({ length: month.getDay() }, (_, i) => (
          <span key={i} />
        ))}
        {Array.from(
          { length: new Date(month.getFullYear(), current + 1, 0).getDate() },
          (_, i) => {
            const key =
              local(month).slice(0, 8) + String(i + 1).padStart(2, "0");
            return (
              <button
                aria-pressed={key === day}
                key={key}
                className={days.has(key) ? "marked" : ""}
                onClick={() => setDay(key)}
              >
                {i + 1}
                <span className="date-colors">
                  {[...(days.get(key) ?? [])].slice(0, 5).map((c) => (
                    <i key={c} style={{ background: c }} />
                  ))}
                </span>
              </button>
            );
          },
        )}
      </div>
      <button onClick={() => setDay("")}>Mostrar todas as datas</button>
    </Sheet>
  );
}
export function Diary({
  data,
  commit,
  searching,
  endSearch,
}: { searching: boolean; endSearch: () => void } & Props) {
  const [id, select] = useState(""),
    [q, query] = useState(""),
    [fav, favorite] = useState(false),
    [day, filter] = useState(""),
    [calendar, show] = useState(false);
  const welcomeTaps = useRef<number[]>([]);
  const [welcome, showWelcome] = useState(
    () => !data.experiences.length && !localStorage.getItem("journal-welcome"),
  );
  const [edit, editor] = useState(false),
    [entry, form] = useState<Intake | null>(),
    [limit, more] = useState(80);
  const [profile, view] = useState(""),
    [relativeList, changeTime] = useState(false),
    [actions, reveal] = useState("");
  const touch = useRef<[number, number]>([0, 0]);
  const [mode, setMode] = useState(0);
  const [review, showReview] = useState(false);
  const [timeMenu, menu] = useState(false);
  const now = useMinute();
  useEffect(() => {
    if (searching) {
      select("");
      query("");
    }
  }, [searching]);
  useEffect(() => {
    function openLatest() {
      if (location.hash === "#new" || location.hash === "#latest") endSearch();
      if (location.hash === "#new") {
        showWelcome(false);
        select("");
        form(null);
        history.replaceState(null, "", location.pathname);
        return;
      }
      if (location.hash !== "#latest" || !data.experiences.length) return;
      const last = data.experiences.reduce((a, b) =>
        latest(b) > latest(a) ? b : a,
      );
      select(last.id);
      history.replaceState(null, "", location.pathname);
    }
    openLatest();
    window.addEventListener("hashchange", openLatest);
    return () => window.removeEventListener("hashchange", openLatest);
  }, [data.experiences]);
  const item = data.experiences.find((e) => e.id === id);
  const go = (next: string) => {
    select(next);
    endSearch();
    window.scrollTo(0, 0);
  };
  const save = (updated: Experience) =>
    commit({
      ...data,
      experiences: data.experiences.map((e) =>
        e.id === updated.id
          ? { ...updated, updatedAt: new Date().toISOString() }
          : e,
      ),
    });
  const found = item
    ? []
    : data.experiences
        .filter(
          (e) =>
            (!fav || e.favorite) &&
            (!day || e.records.some((r) => r.time.startsWith(day))) &&
            (!searching ||
              !q ||
              clean(
                [
                  e.title,
                  e.notes,
                  e.location,
                  ...(e.events?.map((n) => n.text) ?? []),
                  ...e.records.flatMap((r) => [
                    r.substance,
                    display(r.substance),
                    r.notes,
                    r.consumer,
                  ]),
                ].join(" "),
              ).includes(clean(q))),
        )
        .sort((a, b) => latest(b).localeCompare(latest(a)));
  const total = item ? totals(item.records) : [];
  const first = item?.records[0].time ?? "";
  const activityTime = Math.max(now, Date.now());
  const recentExperience = found.find((experience) => {
    const age = activityTime - Date.parse(latest(experience));
    return age >= 0 && age < 12 * 3600000;
  });
  const current = item && now - Date.parse(latest(item)) < 12 * 3600000;
  const timeText = (time: string) =>
    mode === 3
      ? "+" + elapsed(Date.parse(time) - Date.parse(first))
      : mode === 2 || (mode === 0 && current)
        ? relative(time, now)
        : clock(time);
  const risk = item ? interactions(item.records) : [];
  return (
    <>
      {item ? (
        <article
          className="detail"
          onTouchStart={(e) => {
            const t = e.touches[0];
            touch.current = [t.clientX, t.clientY];
          }}
          onTouchEnd={(e) => {
            const [x, y] = touch.current,
              t = e.changedTouches[0];
            if (
              x < 28 &&
              t.clientX - x > 85 &&
              Math.abs(y - t.clientY) < 38 &&
              !document.querySelector("dialog[open]") &&
              !(e.target as Element).closest(".chart,.location-map")
            )
              go("");
          }}
        >
          <div className="tools detail-head">
            <button
              className="round"
              aria-label="Diário"
              onClick={() => go("")}
            >
              <ChevronLeft />
            </button>
            <strong>{item.title || date(first)}</strong>
            <button
              className="round"
              aria-label="Formato dos horários"
              title="Alternar horários"
              onClick={() => menu(true)}
            >
              <Clock3 size={19} />
            </button>
            <button
              className="round"
              aria-label="Editar"
              onClick={() => editor(true)}
            >
              <Pencil size={19} />
            </button>
          </div>
          {timeMenu && (
            <Sheet title="Horários" close={() => menu(false)}>
              <section>
                {[
                  "Automático",
                  "Data e hora",
                  "Tempo relativo a agora",
                  "Desde o início",
                ].map((option, index) => (
                  <button
                    className="row"
                    key={option}
                    aria-pressed={mode === index}
                    onClick={() => {
                      setMode(index);
                      menu(false);
                    }}
                  >
                    {option}
                    {index === mode ? " ✓" : ""}
                  </button>
                ))}
              </section>
            </Sheet>
          )}
          <div className="tools dateline">
            <small>
              {new Date(first).toLocaleDateString("pt-BR", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </small>
            <button
              aria-label="Favoritar experiência"
              aria-pressed={item.favorite}
              onClick={() => save({ ...item, favorite: !item.favorite })}
            >
              <Star size={18} fill={item.favorite ? "currentColor" : "none"} />
            </button>
          </div>
          {[...Map.groupBy(item.records, (r) => r.consumer || "")]
            .sort(([a], [b]) => Number(!!a) - Number(!!b))
            .map(([person, records]) => (
              <div key={person}>
                {person && <h2>{person}</h2>}
                <section className="experience">
                  <Timeline
                    item={{
                      ...item,
                      records,
                      events: person ? [] : item.events,
                    }}
                    data={data}
                  />
                  {records.map((r) => {
                    const a = parseAmount(r);
                    return (
                      <button
                        className="row intake"
                        key={r.id}
                        onClick={() => form(r)}
                        aria-label={
                          "Editar registro de " + display(r.substance)
                        }
                      >
                        <span
                          className="strip"
                          style={{ background: tint(data, r.substance) }}
                        />
                        <span className="grow">
                          <small>
                            {timeText(r.time)}
                            {r.endTime ? " – " + timeText(r.endTime) : ""}
                          </small>
                          <b>{display(r.substance)}</b>
                          {r.consumer && <small>{r.consumer}</small>}
                          <span className="amount">
                            {a.value == null && r.amount
                              ? r.amount
                              : describe(a)}
                          </span>
                          {r.originalAmount && (
                            <small>Original · {r.originalAmount}</small>
                          )}
                          {r.notes && <small>{r.notes}</small>}
                        </span>
                        <span className="meta">
                          <span className="badge">
                            {!info(r) &&
                            !r.route &&
                            data.profiles?.[r.substance]?.custom
                              ? "personalizado"
                              : routeLabel(r.route)}
                          </span>
                          {!data.settings?.hideDots && (
                            <Strength level={dots(a, info(r)?.dose)} />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </section>
              </div>
            ))}
          {!!total.length && (
            <>
              <h2>Dose acumulada</h2>
              <section>
                {total.map((t) => (
                  <div key={JSON.stringify([t.name, t.route])} className="row">
                    <span
                      className="strip"
                      style={{ background: tint(data, t.name) }}
                    />
                    <div className="grow">
                      <b>{display(t.name)}</b>
                      <small>
                        {routeLabel(t.route)} · {t.count}{" "}
                        {t.count === 1 ? "registro" : "registros"}
                      </small>
                    </div>
                    <div className="meta">
                      <b>{describe(t.amount)}</b>
                      {!data.settings?.hideDots && <Strength level={t.level} />}
                    </div>
                  </div>
                ))}
              </section>
              <p>
                Total registrado nesta experiência. Não representa a quantidade
                no organismo.
              </p>
            </>
          )}
          {!!risk.length && (
            <>
              <h2>Interações no catálogo</h2>
              <section>
                {risk.map((r) => (
                  <div className="row" key={r.a + r.b}>
                    <div>
                      {display(r.a)} / {display(r.b)}
                      <small className="red">{warnings[r.level]}</small>
                    </div>
                  </div>
                ))}
              </section>
            </>
          )}
          {data.settings?.detailed && !data.settings.hideTolerance && (
            <ExperienceBands data={data} records={item.records} />
          )}
          {data.settings?.detailed && !data.settings.hideInfo && (
            <>
              <h2>Informações</h2>
              <section>
                {[
                  ...new Set(item.records.map((r) => canonical(r.substance))),
                ].map((n) => (
                  <button key={n} className="row" onClick={() => view(n)}>
                    <span
                      className="strip"
                      style={{ background: tint(data, n) }}
                    />
                    <span className="grow">{display(n)}</span>
                    {arrow}
                  </button>
                ))}
              </section>
            </>
          )}
          {profile && (
            <CatalogDetail
              name={profile}
              data={data}
              commit={commit}
              close={() => view("")}
            />
          )}
          {data.settings?.detailed && (
            <button onClick={() => showReview(true)}>Revisar interações</button>
          )}
          {review && (
            <Sheet title="Interações" close={() => showReview(false)}>
              <p>
                O catálogo é incompleto. A ausência de alerta não indica
                segurança.
              </p>
              {[
                ...new Set(
                  item.records
                    .filter((r) => !r.consumer)
                    .map((r) => canonical(r.substance)),
                ),
              ].map((n) => (
                <section key={n} className="info">
                  <b>{display(n)}</b>
                  {Object.entries(lookup(n)?.interactions ?? {}).map(
                    ([k, v]) =>
                      v.length > 0 && (
                        <p key={k}>
                          {warnings[k as keyof typeof warnings]} ·{" "}
                          {v.join(", ")}
                        </p>
                      ),
                  )}
                </section>
              ))}
            </Sheet>
          )}
          <h2>Notas</h2>
          <section>
            <button className="row note" onClick={() => editor(true)}>
              {item.notes || "Adicionar nota"}
            </button>
            {item.events
              ?.slice()
              .sort((a, b) => a.time.localeCompare(b.time))
              .map((n) => (
                <button key={n.id} className="row" onClick={() => editor(true)}>
                  <span>
                    <small>
                      {n.time ? clock(n.time) : "Geral"} ·{" "}
                      {n.kind === "note" ? "Nota" : "Avaliação"}
                    </small>
                    {n.text}
                  </span>
                </button>
              ))}
          </section>
          {(item.location || item.coordinates) && (
            <>
              <h2>Localização</h2>
              <Location place={item} />
            </>
          )}
          <button
            className="red"
            aria-label="Excluir experiência"
            onClick={async () => {
              if (
                confirm("Excluir experiência e todos os registros?") &&
                (await commit({
                  ...data,
                  experiences: data.experiences.filter((e) => e.id !== id),
                  deleted: { ...data.deleted, [id]: new Date().toISOString() },
                }))
              )
                go("");
            }}
          >
            <Trash2 size={18} />
            Excluir experiência
          </button>
          {edit && (
            <Editor item={item} save={save} close={() => editor(false)} />
          )}
        </article>
      ) : (
        <article className="diary-list">
          <div className="tools">
            <button
              className="round"
              aria-label="Calendário"
              onClick={() => show(true)}
            >
              <CalendarDays size={20} />
            </button>
            <button
              className="round"
              aria-label="Horários relativos"
              aria-pressed={relativeList}
              onClick={() => changeTime(!relativeList)}
            >
              <Clock3 size={19} />
            </button>
            <button
              className="round"
              aria-label="Somente favoritos"
              aria-pressed={fav}
              onClick={() => favorite(!fav)}
            >
              <Star size={19} fill={fav ? "currentColor" : "none"} />
            </button>
          </div>
          <h1>{searching ? "Buscar" : "Diário"}</h1>
          {searching && (
            <SearchBox
              value={q}
              set={query}
              placeholder="Buscar experiências"
            />
          )}
          {day && (
            <button onClick={() => filter("")}>{date(day + "T12:00")} ×</button>
          )}
          {calendar && (
            <Calendar
              data={data}
              day={day}
              setDay={(v) => {
                filter(v);
                show(false);
              }}
            />
          )}
          {welcome && !data.experiences.length && !searching ? (
            <Welcome
              toggle={() => {
                const now = Date.now();
                welcomeTaps.current = [
                  ...welcomeTaps.current.filter((v) => now - v < 1000),
                  now,
                ];
                if (welcomeTaps.current.length === 3) {
                  welcomeTaps.current = [];
                  void commit({
                    ...data,
                    settings: {
                      ...data.settings,
                      detailed: !data.settings?.detailed,
                    },
                  });
                }
              }}
              done={() => {
                localStorage.setItem("journal-welcome", "1");
                showWelcome(false);
              }}
            />
          ) : (
            !found.length && (
              <div className="empty">
                <BookOpen size={46} />
                <h2>
                  {data.experiences.length
                    ? "Nenhum resultado"
                    : "Seu diário está vazio"}
                </h2>
                <p>
                  {data.experiences.length
                    ? "Ajuste os filtros ou tente outra busca."
                    : "Toque em + para adicionar o primeiro registro."}
                </p>
              </div>
            )
          )}
          {recentExperience && !searching && !day && !fav && (
            <button
              className="diary-activity"
              onClick={() => go(recentExperience.id)}
            >
              <Clock3 size={21} aria-hidden />
              <span>
                <strong>Experiência recente</strong>
                <small>
                  Último registro de consumo{" "}
                  {relative(latest(recentExperience), activityTime)}
                </small>
              </span>
              <ChevronRight size={18} aria-hidden />
            </button>
          )}
          {found.slice(0, limit).map((e) => {
            const names = [
              ...new Set(e.records.map((r) => canonical(r.substance))),
            ];
            const people = [
              ...new Set(e.records.map((r) => r.consumer).filter(Boolean)),
            ];
            const ratings = e.events?.filter((n) => n.kind === "rating") ?? [];
            const rating =
              ratings.find((n) => !n.time) ??
              ratings.sort(
                (a, b) =>
                  ["−", "±", "+", "++", "+++", "++++"].indexOf(b.text) -
                  ["−", "±", "+", "++", "+++", "++++"].indexOf(a.text),
              )[0];
            const recent =
              relativeList || now - Date.parse(latest(e)) < 12 * 3600000;
            return (
              <div className="swipe" key={e.id}>
                <button
                  className="journal-row"
                  onTouchStart={(ev) => {
                    const t = ev.touches[0];
                    touch.current = [t.clientX, t.clientY];
                  }}
                  onTouchEnd={(ev) => {
                    const t = ev.changedTouches[0],
                      dx = t.clientX - touch.current[0];
                    if (
                      Math.abs(dx) > 50 &&
                      Math.abs(t.clientY - touch.current[1]) < 35
                    )
                      reveal(dx < 0 ? e.id : "");
                  }}
                  onContextMenu={(ev) => {
                    ev.preventDefault();
                    reveal(e.id);
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === "ArrowLeft") reveal(e.id);
                    if (ev.key === "Escape") reveal("");
                  }}
                  onClick={() => (actions ? reveal("") : go(e.id))}
                >
                  <span className="strip">
                    {names.map((n) => (
                      <i key={n} style={{ background: tint(data, n) }} />
                    ))}
                  </span>
                  <span className="grow">
                    <b>{e.title || date(e.records[0].time)}</b>
                    <span>
                      {names.map(display).join(", ")}{" "}
                      {rating && <small>{rating.text}</small>}
                    </span>
                    {!!people.length && <small>Com {people.join(", ")}</small>}
                    <small>
                      {recent
                        ? relative(latest(e), now)
                        : new Date(latest(e)).toLocaleDateString("pt-BR", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                      {e.location && " · " + e.location}
                    </small>
                  </span>
                  {e.favorite && (
                    <Star size={15} fill="#ffba00" stroke="#ffba00" />
                  )}
                  {e.notes && <MessageSquareText size={15} className="muted" />}
                  {arrow}
                </button>
                {actions === e.id && (
                  <div className="swipe-actions">
                    <button
                      aria-label="Alternar favorito"
                      onClick={() => {
                        void save({ ...e, favorite: !e.favorite });
                        reveal("");
                      }}
                    >
                      <Star />
                    </button>
                    <button
                      aria-label="Excluir experiência"
                      onClick={() => {
                        if (
                          confirm("Excluir experiência e todos os registros?")
                        )
                          void commit({
                            ...data,
                            experiences: data.experiences.filter(
                              (x) => x !== e,
                            ),
                            deleted: {
                              ...data.deleted,
                              [e.id]: new Date().toISOString(),
                            },
                          });
                        reveal("");
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {limit < found.length && (
            <button onClick={() => more(limit + 100)}>Mostrar mais</button>
          )}
        </article>
      )}
      <button
        className="new"
        aria-label={item ? "Adicionar registro" : "Nova experiência"}
        onClick={() => form(null)}
      >
        <Plus size={31} />
      </button>
      {entry !== undefined && (
        <Entry
          data={data}
          commit={commit}
          record={entry ?? undefined}
          target={item}
          close={() => form(undefined)}
          done={(n) => {
            form(undefined);
            go(n);
          }}
        />
      )}
    </>
  );
}
