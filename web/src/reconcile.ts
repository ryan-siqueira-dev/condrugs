import type { Experience, Journal } from "./store";

export const empty: Journal = {
  experiences: [],
  theme: "auto",
  favorites: [],
  deleted: {},
};
export const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

// Changes are relative to the last acknowledged snapshot, independent of device clocks.
export function reconcile(
  base: Journal,
  local: Journal,
  remote: Journal,
): Journal {
  const index = (j: Journal) => new Map(j.experiences.map((e) => [e.id, e]));
  const b = index(base),
    l = index(local),
    r = index(remote);
  const deleted = { ...remote.deleted, ...local.deleted };
  const experiences: Experience[] = [];
  const copies: Experience[] = [];
  const copy = (item: Experience) => {
    const title = "Revisar · " + (item.title || item.records[0].substance);
    const duplicate = { ...item, title, id: crypto.randomUUID() };
    if (
      ![...remote.experiences, ...local.experiences].some((e) =>
        same({ ...e, id: "" }, { ...duplicate, id: "" }),
      )
    )
      copies.push(duplicate);
  };
  for (const id of new Set([...r.keys(), ...l.keys()])) {
    const before = b.get(id),
      here = l.get(id),
      there = r.get(id);
    if (Object.hasOwn(deleted, id)) {
      const edited = here ?? there;
      if (edited && !same(edited, before)) copy(edited);
      continue;
    }
    if (
      here &&
      there &&
      !same(here, there) &&
      !same(here, before) &&
      !same(there, before)
    ) {
      experiences.push(there);
      copy(here);
    } else {
      const next = same(here, before) ? (there ?? here) : (here ?? there);
      if (next) experiences.push(next);
    }
  }
  const favorites = [
    ...new Set([...remote.favorites, ...local.favorites]),
  ].filter(
    (name) =>
      !base.favorites.includes(name) ||
      (remote.favorites.includes(name) && local.favorites.includes(name)),
  );
  // Merge independent settings without reverting changes on the other device.
  function options<T extends object>(
    b: T | undefined,
    l: T | undefined,
    r: T | undefined,
  ) {
    if (!l && !r) return undefined;
    const result = { ...r } as T;
    if (l)
      for (const k of Object.keys(l) as (keyof T)[]) {
        if (!same(b?.[k], l[k]) || !Object.hasOwn(result, k)) result[k] = l[k];
      }
    return result;
  }
  return {
    sprays: options(base.sprays, local.sprays, remote.sprays),
    units: options(base.units, local.units, remote.units),
    profiles: options(base.profiles, local.profiles, remote.profiles),
    settings: options(base.settings, local.settings, remote.settings),
    experiences: [...copies, ...experiences],
    favorites,
    deleted,
    theme: local.theme === base.theme ? remote.theme : local.theme,
  };
}
