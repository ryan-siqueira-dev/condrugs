import { useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  Plus,
  Star,
  Trash2,
  BookOpen,
  SquarePen,
} from "lucide-react";
import type { Journal, Experience, Intake } from "./store";
import {
  color,
  date,
  local,
  clean,
  names,
  latest,
  Sheet,
  Dots,
  arrow,
  SearchBox,
} from "./shared";
import catalog from "./catalog.json";
type Commit = (next: Journal) => Promise<boolean>;
function blank(): Intake {
  return {
    id: crypto.randomUUID(),
    substance: "",
    time: local(),
    amount: "",
    notes: "",
    route: "",
  };
}
function Form({
  initial,
  save,
  close,
}: {
  initial: Experience;
  save: (item: Experience) => Promise<boolean>;
  close: () => void;
}) {
  const [item, set] = useState(initial);
  const [busy, setBusy] = useState(false);
  function update(i: number, patch: Partial<Intake>) {
    set({
      ...item,
      records: item.records.map((r, j) => (i === j ? { ...r, ...patch } : r)),
    });
  }
  return (
    <Sheet
      title={initial.updatedAt ? "Editar experiência" : "Nova experiência"}
      close={close}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          if (
            await save({
              ...item,
              title: item.title.trim(),
              updatedAt: new Date().toISOString(),
              records: item.records
                .map((r) => ({ ...r, substance: r.substance.trim() }))
                .sort((a, b) => a.time.localeCompare(b.time)),
            })
          )
            close();
          setBusy(false);
        }}
      >
        <section>
          <label>
            Título
            <input
              placeholder="Usar a data"
              value={item.title}
              onChange={(e) => set({ ...item, title: e.target.value })}
            />
          </label>
        </section>
        <datalist id="catalog">
          {catalog.map((s) => (
            <option key={s.name} value={s.name}>
              {s.aliases.join(", ")}
            </option>
          ))}
        </datalist>
        {item.records.map((r, i) => (
          <div key={r.id}>
            <h3>Registro {i + 1}</h3>
            <section>
              <label>
                Substância
                <input
                  required
                  pattern=".*\S.*"
                  list="catalog"
                  placeholder="Nome"
                  value={r.substance}
                  onChange={(e) => update(i, { substance: e.target.value })}
                />
              </label>
              <label>
                Data e hora
                <input
                  type="datetime-local"
                  required
                  value={r.time}
                  onChange={(e) => update(i, { time: e.target.value })}
                />
              </label>
              <label>
                Quantidade
                <input
                  placeholder="Valor e unidade"
                  value={r.amount}
                  onChange={(e) => update(i, { amount: e.target.value })}
                />
              </label>
              <label>
                Via
                <input
                  placeholder="Opcional"
                  value={r.route}
                  onChange={(e) => update(i, { route: e.target.value })}
                />
              </label>
              <label>
                Nota
                <input
                  value={r.notes}
                  onChange={(e) => update(i, { notes: e.target.value })}
                  placeholder="Opcional"
                />
              </label>
              {item.records.length > 1 && (
                <button
                  type="button"
                  className="row red"
                  onClick={() =>
                    set({
                      ...item,
                      records: item.records.filter((a) => a !== r),
                    })
                  }
                >
                  Remover registro
                </button>
              )}
            </section>
          </div>
        ))}
        <button
          type="button"
          className="line"
          onClick={() => set({ ...item, records: [...item.records, blank()] })}
        >
          <Plus />
          Adicionar registro
        </button>
        <section>
          <textarea
            aria-label="Notas da experiência"
            rows={3}
            placeholder="Notas da experiência"
            value={item.notes}
            onChange={(e) => set({ ...item, notes: e.target.value })}
          />
        </section>
        <button className="primary" disabled={busy}>
          Salvar experiência
        </button>
      </form>
    </Sheet>
  );
}
function Timeline({ item }: { item: Experience }) {
  const points = item.records.map((r) => ({ ...r, ts: Date.parse(r.time) }));
  const min = points[0].ts,
    max = points[points.length - 1].ts;
  const rows = names(item);
  const label = (t: number) =>
    new Date(t).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <div className="timeline" aria-label="Horários dos registros">
      {rows.map((name) => (
        <div key={name} className="track">
          {points
            .filter((p) => p.substance === name)
            .map((p) => (
              <span
                key={p.id}
                title={name + " · " + label(p.ts)}
                style={{
                  background: color(name),
                  left:
                    (max === min ? 50 : (100 * (p.ts - min)) / (max - min)) +
                    "%",
                }}
              />
            ))}
        </div>
      ))}
      <div className="axis">
        <small>{label(min)}</small>
        {max !== min && <small>{label(max)}</small>}
      </div>
    </div>
  );
}
export function Diary({ data, commit }: { data: Journal; commit: Commit }) {
  const [search, query] = useState(""),
    [day, setDay] = useState(""),
    [favorite, fav] = useState(false),
    [calendar, showCalendar] = useState(false);
  const [id, select] = useState(""),
    [edit, editor] = useState<Experience | null>(null);
  const selected = data.experiences.find((e) => e.id === id);
  const found = data.experiences
    .filter(
      (e) =>
        (!favorite || e.favorite) &&
        (!day || e.records.some((r) => r.time.slice(0, 10) === day)) &&
        clean(
          [
            e.title,
            e.notes,
            ...e.records.flatMap((r) => [r.substance, r.notes]),
          ].join(" "),
        ).includes(clean(search.trim())),
    )
    .sort((a, b) => latest(b).localeCompare(latest(a)));
  function save(item: Experience) {
    return commit({
      ...data,
      experiences: [item, ...data.experiences.filter((e) => e.id !== item.id)],
    });
  }
  function add() {
    editor({
      id: crypto.randomUUID(),
      title: "",
      updatedAt: "",
      notes: "",
      favorite: false,
      records: [
        { ...blank(), time: (day || local().slice(0, 10)) + local().slice(10) },
      ],
    });
  }
  const star = (active: boolean) => (
    <Star fill={active ? "currentColor" : "none"} />
  );
  return (
    <>
      {selected ? (
        <>
          <div className="tools">
            <button onClick={() => select("")}>
              <ChevronLeft />
              Diário
            </button>
            <button
              aria-label="Favoritar experiência"
              aria-pressed={selected.favorite}
              onClick={() =>
                save({
                  ...selected,
                  favorite: !selected.favorite,
                  updatedAt: new Date().toISOString(),
                })
              }
            >
              {star(selected.favorite)}
            </button>
            <button aria-label="Editar" onClick={() => editor(selected)}>
              <SquarePen />
            </button>
          </div>
          <h1>{selected.title || date(latest(selected))}</h1>
          <h3>Linha do tempo</h3>
          <section>
            <Timeline item={selected} />
            {selected.records.map((r) => (
              <div key={r.id} className="row">
                <Dots list={[r.substance]} />
                <div className="grow">
                  {r.substance}
                  <small>
                    {date(r.time)} às {r.time.slice(11, 16)}{" "}
                    {r.route && " · " + r.route}
                  </small>
                  {r.notes && <p>{r.notes}</p>}
                </div>
                <b>{r.amount}</b>
              </div>
            ))}
          </section>
          <h3>Notas</h3>
          <section>
            <button className="row note" onClick={() => editor(selected)}>
              {selected.notes || "Adicionar nota"}
            </button>
          </section>
          <div className="tools">
            <button
              onClick={() =>
                editor({ ...selected, records: [...selected.records, blank()] })
              }
            >
              <Plus />
              Adicionar registro
            </button>
            <button
              className="red"
              aria-label="Excluir experiência"
              onClick={async () => {
                if (
                  confirm("Excluir experiência e todos os registros?") &&
                  (await commit({
                    ...data,
                    experiences: data.experiences.filter((e) => e !== selected),
                    deleted: {
                      ...data.deleted,
                      [id]: new Date().toISOString(),
                    },
                  }))
                )
                  select("");
              }}
            >
              <Trash2 />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="tools">
            <h1>Diário</h1>
            <button
              aria-label="Filtrar favoritos"
              aria-pressed={favorite}
              onClick={() => fav(!favorite)}
            >
              {star(favorite)}
            </button>
            <button
              aria-label="Calendário"
              aria-pressed={calendar}
              onClick={() => {
                showCalendar(!calendar);
                setDay("");
              }}
            >
              <CalendarDays />
            </button>
          </div>
          <SearchBox
            value={search}
            set={query}
            placeholder="Buscar experiências"
          />
          {calendar && (
            <section>
              <label>
                Calendário
                <input
                  type="date"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                />
              </label>
            </section>
          )}
          {!found.length && (
            <div className="empty">
              <BookOpen size={50} />
              <h2>
                {data.experiences.length
                  ? "Nenhum resultado"
                  : "Seu diário está vazio"}
              </h2>
              <p>
                {data.experiences.length
                  ? "Ajuste os filtros ou tente outra busca."
                  : "Registre uma experiência para começar."}
              </p>
            </div>
          )}
          {["Hoje", "Anteriores"].map((group, i) => {
            const items = found.filter(
              (e) => Number(!latest(e).startsWith(local().slice(0, 10))) === i,
            );
            return (
              items.length > 0 && (
                <div key={group}>
                  <h2>{group}</h2>
                  <section>
                    {items.map((e) => (
                      <button
                        className="row"
                        key={e.id}
                        onClick={() => select(e.id)}
                      >
                        <Dots list={names(e)} />
                        <div className="grow">
                          <b>{e.title || date(latest(e))}</b>
                          <small>{names(e).join(", ")}</small>
                        </div>
                        {e.favorite && <Star size={16} fill="currentColor" />}
                        <small>
                          {e.title
                            ? new Date(latest(e)).toLocaleDateString("pt-BR")
                            : latest(e).slice(11, 16)}
                        </small>
                        {arrow}
                      </button>
                    ))}
                  </section>
                </div>
              )
            );
          })}
          <button className="new" onClick={add}>
            <Plus size={20} />
            Nova experiência
          </button>
        </>
      )}
      {edit && (
        <Form
          initial={edit}
          close={() => editor(null)}
          save={async (item) => {
            const ok = await save(item);
            if (ok) {
              select(item.id);
              query("");
              setDay("");
              fav(false);
            }
            return ok;
          }}
        />
      )}
    </>
  );
}
