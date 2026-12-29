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
export const latest = (e: Experience) => e.records[e.records.length - 1].time;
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
  toolbar,
  children,
}: {
  title: string;
  close: () => void;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // React's autoFocus runs before the dialog is visible on initial mount.
    dialog.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => {
      dialog.close();
      // Native close events on detached dialogs do not reach the document.
      queueMicrotask(() =>
        window.dispatchEvent(new Event("journal-sheet-closed")),
      );
    };
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      {toolbar ?? (
        <header>
          <button aria-label="Fechar" onClick={close}>
            <X />
          </button>
          <b>{title}</b>
        </header>
      )}
      {children}
    </dialog>
  );
}
export const arrow = <ChevronRight size={19} className="muted" />;
