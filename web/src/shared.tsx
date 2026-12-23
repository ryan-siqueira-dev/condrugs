import { ChevronRight, Search, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { Experience } from "./store";
export function local(d = new Date()) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function date(time: string) {
  return new Date(time).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
export const clean = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export function color(name: string) {
  const colors = [
    "#0a84ff",
    "#ff375f",
    "#af52de",
    "#ef7900",
    "#008e88",
    "#5856d6",
    "#e04c8c",
    "#26b95c",
  ];
  if (["caffeine", "cafeina"].includes(clean(name))) return "#26b95c";
  return colors[
    Array.from(clean(name)).reduce(
      (h, c) => (31 * h + c.charCodeAt(0)) >>> 0,
      0,
    ) % colors.length
  ];
}
export const latest = (e: Experience) => e.records[e.records.length - 1].time;
export const names = (e: Experience) =>
  Array.from(new Set(e.records.map((r) => r.substance)));
export function Dots({ list }: { list: string[] }) {
  return (
    <span
      className="disk"
      style={{
        background:
          "conic-gradient(" +
          list
            .map(
              (n, i) =>
                color(n) +
                " " +
                (i / list.length) * 100 +
                "% " +
                ((i + 1) / list.length) * 100 +
                "%",
            )
            .join(",") +
          ")",
      }}
    />
  );
}
export function SearchBox({
  value,
  set,
  placeholder = "Buscar",
}: {
  value: string;
  set: (s: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search">
      <Search size={19} />
      <input
        aria-label={placeholder}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <header>
        <button aria-label="Fechar" onClick={close}>
          <X />
        </button>
        <b>{title}</b>
      </header>
      {children}
    </dialog>
  );
}
export const arrow = <ChevronRight size={19} className="muted" />;
