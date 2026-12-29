import { protect, reveal, type ProtectedDevice } from "./passkey.ts";
import { unitSchema } from "./units.ts";
import { nativeJournal } from "./native.ts";
import { empty, reconcile, same } from "./reconcile.ts";
import Dexie, { type Table } from "dexie";
import { z } from "zod";
const text = z.string();
const id = text.min(1);
const when = z.iso.datetime({ local: true });
const record = z.object({
  id,
  substance: text.trim().min(1),
  amount: text,
  originalAmount: text.optional(),
  value: z.number().nonnegative().optional(),
  unit: text.optional(),
  estimate: z.boolean().optional(),
  deviation: z.number().nonnegative().optional(),
  endTime: when.optional(),
  delay: z.number().min(0).max(4).optional(),
  consumer: text.optional(),
  route: text,
  time: when,
  notes: text,
});
const experience = z.object({
  id,
  title: text,
  notes: text,
  favorite: z.boolean(),
  records: z.array(record).min(1),
  updatedAt: text,
  location: text.optional(),
  coordinates: z.tuple([z.number(), z.number()]).optional(),
  events: z
    .array(
      z.object({
        id,
        time: when.or(z.literal("")),
        text,
        kind: z.enum(["note", "rating"]),
        color: z
          .string()
          .regex(/^#[0-9a-f]{6}$/i)
          .optional(),
        visible: z.boolean().optional(),
      }),
    )
    .optional(),
});
const state = z.object({
  experiences: z.array(experience),
  theme: z.enum(["auto", "light", "dark"]),
  favorites: z.array(text),
  deleted: z.record(text, text),
  settings: z
    .object({
      detailed: z.boolean(),
      individual: z.boolean(),
      independent: z.boolean(),
      preferredSpray: text.optional(),
      hideInfo: z.boolean(),
      hideTolerance: z.boolean(),
      hideDots: z.boolean(),
    })
    .partial()
    .optional(),
  sprays: z
    .record(
      id,
      z.object({
        name: text,
        contentInMl: z.number().positive(),
        numSprays: z.number().positive(),
        deleted: z.boolean().optional(),
      }),
    )
    .optional(),
  units: z.record(id, unitSchema).optional(),
  profiles: z
    .record(
      text,
      z.object({
        color: text.regex(/^#[0-9a-f]{6}$/i).optional(),
        unit: text.optional(),
        description: text.optional(),
        deleted: z.boolean().optional(),
        custom: z.boolean().optional(),
      }),
    )
    .optional(),
});
export type Journal = z.infer<typeof state>;
export type Experience = z.infer<typeof experience>;
export type Intake = z.infer<typeof record>;
const envelope = z.object({
  version: z.literal(2),
  salt: text,
  iv: text,
  cipher: text,
});
type Sealed = z.infer<typeof envelope>;
type Row = Sealed & {
  id: string;
  revision: number;
  base?: Sealed;
  remoteRevision?: string;
};
const db = new Dexie("journal-private");
db.version(1).stores({ vault: "id" });
db.version(2).stores({ devices: "id" });
const vault: Table<Row, string> = db.table("vault");
type CipherKey = { salt: string; key: CryptoKey };
type Device = {
  id: "current";
  proof: string;
  key: CryptoKey;
  remote: CipherKey;
};
const devices: Table<Device | ProtectedDevice, string> = db.table("devices");

async function forget(proof: string) {
  await db.transaction("rw", devices, async () => {
    if ((await devices.get("current"))?.proof === proof)
      await devices.delete("current");
  });
}
export class SessionExpired extends Error {}
const bytes = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
function encode(raw: Uint8Array) {
  let result = "";
  for (let i = 0; i < raw.length; i += 8192)
    result += String.fromCharCode(...raw.subarray(i, i + 8192));
  return btoa(result);
}
const random = (length: number) =>
  encode(crypto.getRandomValues(new Uint8Array(length)));
async function derive(password: string, salt: string, forWrapping = false) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: 600000 },
    key,
    { name: "AES-GCM", length: 256 },
    forWrapping,
    ["encrypt", "decrypt"],
  );
}
async function seal(
  data: Journal,
  key: CryptoKey,
  salt: string,
  account?: string,
): Promise<Sealed> {
  const iv = random(12);
  const raw = new TextEncoder().encode(
    JSON.stringify({ ...state.parse(data), account }),
  );
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: bytes(iv) },
    key,
    raw,
  );
  return { version: 2, iv, salt, cipher: encode(new Uint8Array(cipher)) };
}
async function decrypt(row: Sealed, key: CryptoKey) {
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes(row.iv) },
    key,
    bytes(row.cipher),
  );
  return JSON.parse(new TextDecoder().decode(raw));
}
async function open(row: Sealed, key: CryptoKey) {
  return state.parse(await decrypt(row, key));
}
export interface JournalStore {
  save: (data: Journal) => Promise<void>;
  backup: (data: Journal) => Promise<Sealed>;
  sync: () => Promise<Journal>;
  readonly remembered: boolean;
  readonly protectedAccess: boolean;
  protectAccess: (password: string) => Promise<void>;
  readonly awaitingLogin: boolean;
  isCurrent: () => Promise<boolean>;
  close: () => Promise<void>;
}
export function unlock(email: string, password: string, remember = false) {
  return connect(email, password, remember);
}
export const hasPasskey = async () => {
  const row = await devices.get("current");
  return !!row && "encrypted" in row;
};
export async function unlockPasskey() {
  const row = await devices.get("current");
  if (!row || !("encrypted" in row)) throw Error();
  const saved = await reveal(row);
  const read = (raw: string) =>
    crypto.subtle.importKey("raw", bytes(raw), "AES-GCM", false, [
      "encrypt",
      "decrypt",
    ]);
  try {
    return await connect(
      "",
      "",
      false,
      {
        id: "current",
        proof: saved.proof,
        key: await read(saved.local),
        remote: { key: await read(saved.remote), salt: saved.salt },
      },
      row.proof,
    );
  } catch (error) {
    if (error instanceof SessionExpired) await forget(row.proof);
    throw error;
  }
}
export async function resume() {
  const device = await devices.get("current");
  if (!device || "encrypted" in device) return;
  try {
    return await connect("", "", false, device);
  } catch {
    await forget(device.proof);
  }
}
async function connect(
  email: string,
  password: string,
  remember: boolean,
  saved?: Device,
  protectedId?: string,
) {
  const old = await vault.get("owner");
  if (saved && !old) throw new SessionExpired();
  const salt = old?.salt ?? random(16);
  const key = saved?.key ?? (await derive(password, salt));
  let remoteCipher: CipherKey = saved?.remote ?? { key, salt };
  let device = saved?.proof;
  const pending = remember
    ? random(32).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
    : undefined;
  let data = empty;
  let base = empty;
  let remoteRevision = old?.remoteRevision;
  let revision = old?.revision ?? 0;
  let token = "";
  let closed = false;
  if (old) {
    try {
      const local = await decrypt(old, key);
      data = state.parse(local);
      email ||= local.account || "";
      if (old.base) base = await open(old.base, key);
    } catch {
      throw Error(
        "Não foi possível desbloquear o diário local com essa senha.",
      );
    }
  }
  email = email.trim().toLowerCase();
  async function login() {
    if (closed) throw Error();
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Journal": "1" },
      body: JSON.stringify(
        device ? { device } : { email, password, device: pending },
      ),
      signal: AbortSignal.timeout(device ? 3000 : 8000),
    });
    if (response.status === 429)
      throw Error("Aguarde um minuto para tentar novamente.");
    if (response.status === 401 && device) throw new SessionExpired();
    if (response.status === 401) throw Error("E-mail ou senha incorretos.");
    if (response.status !== 204) throw Error("Serviço de acesso indisponível.");
    if (closed) throw Error();
    token = response.headers.get("X-Journal-Token") ?? "";
    if (!token) throw Error("Sessão indisponível.");
    const serverSalt = response.headers.get("X-Journal-Salt");
    if (serverSalt && serverSalt !== remoteCipher.salt) {
      if (device) throw new SessionExpired();
      remoteCipher = {
        salt: serverSalt,
        key: serverSalt === salt ? key : await derive(password, serverSalt),
      };
    }
    if (closed) throw Error();
    if (!old && revision === 0) await persist(data);
    // Keep the opt-in across network failures. The first successful login
    // may happen during sync, after the local journal is already open.
    if (
      !device &&
      pending &&
      serverSalt &&
      response.headers.get("X-Journal-Remembered") === "1"
    ) {
      device = pending;
      password = "";
      try {
        await devices.put({
          id: "current",
          proof: device,
          key,
          remote: remoteCipher,
        });
      } catch {
        await store.close();
        throw new SessionExpired(
          "Não foi possível lembrar o acesso. Desative a opção para entrar só desta vez.",
        );
      }
      void navigator.storage?.persist?.().catch(() => {});
    }
  }
  let hasBase = !!old?.base;
  async function persist(next: Journal, ack?: string) {
    const expected = revision;
    const sealed = await seal(next, key, salt, email);
    const snapshot = ack ? await seal(next, key, salt) : undefined;
    await db.transaction("rw", vault, async () => {
      const current = await vault.get("owner");
      if ((current?.revision ?? 0) !== expected)
        throw Error(
          "O diário foi alterado em outra aba. Bloqueie e abra de novo.",
        );
      await vault.put({
        ...sealed,
        id: "owner",
        revision: expected + 1,
        remoteRevision: ack ?? current?.remoteRevision,
        base: snapshot ?? current?.base,
      });
    });
    revision++;
    data = next;
    if (ack) {
      base = next;
      hasBase = true;
      remoteRevision = ack;
    }
  }
  async function request(body?: string) {
    for (let i = 0; i < 2; i++) {
      if (!token) await login();
      if (closed) throw Error();
      const headers: Record<string, string> = {
        "X-Journal": "1",
        "X-Journal-Schema": "4",
        Authorization: "Bearer " + token,
      };
      if (body) headers["Content-Type"] = "application/json";
      else if (remoteRevision)
        headers["If-None-Match"] = '"' + remoteRevision + '"';
      const response = await fetch("/api/journal", {
        method: body ? "PUT" : "GET",
        headers,
        body,
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 426)
        throw Error("O diário precisa de uma atualização para sincronizar.");
      if (response.status !== 401) return response;
      token = "";
    }
    throw Error("Sessão expirada");
  }
  const store: JournalStore = {
    backup: (next) => seal(next, key, salt),
    save: (next) => persist(state.parse(next)),
    get protectedAccess() {
      return !!protectedId;
    },
    async protectAccess(secret) {
      if (!device || closed || protectedId) throw Error();
      const local = await derive(secret, salt, true);
      const row = await vault.get("owner");
      if (!row) throw Error();
      await open(row, local);
      const remote =
        salt === remoteCipher.salt
          ? local
          : await derive(secret, remoteCipher.salt, true);
      const exportRaw = async (k: CryptoKey) =>
        encode(new Uint8Array(await crypto.subtle.exportKey("raw", k)));
      const wrapped = await protect(
        JSON.stringify({
          proof: device,
          local: await exportRaw(local),
          remote: await exportRaw(remote),
          salt: remoteCipher.salt,
        }),
      );
      await db.transaction("rw", devices, async () => {
        if (closed || (await devices.get("current"))?.proof !== device)
          throw Error();
        await devices.put(wrapped);
      });
      protectedId = wrapped.proof;
      const channel = new BroadcastChannel("journal-lock");
      channel.postMessage("protected");
      channel.close();
    },
    get remembered() {
      return !!device;
    },
    get awaitingLogin() {
      return !!pending && !device && !token;
    },
    isCurrent: async () =>
      !device ||
      (await devices.get("current"))?.proof === (protectedId ?? device),
    async close() {
      closed = true;
      password = "";
      if (token || device) {
        const headers: Record<string, string> = { "X-Journal": "1" };
        if (token) headers.Authorization = "Bearer " + token;
        if (device) headers["X-Journal-Device"] = device;
        void fetch("/api/session", {
          method: "DELETE",
          headers,
          keepalive: true,
        }).catch(() => {});
      }
      token = "";
      if (device) await forget(protectedId ?? device);
    },
    async sync() {
      for (let attempt = 0; attempt < 4; attempt++) {
        const expected = revision;
        const response = await request();
        let remote = base,
          version = remoteRevision;
        if (response.status === 204) {
          if (version || hasBase)
            throw Error("Servidor vazio. Confira o backup do PC.");
          remote = empty;
        } else if (response.status === 200) {
          const row = await response.json();
          version = z.string().uuid().parse(row.revision);
          const payload = envelope.parse(row.payload);
          // An old client or a restored snapshot may have used a different
          // salt. Ask for the password again rather than overwriting it.
          let readerKey = remoteCipher.key;
          if (payload.salt !== remoteCipher.salt) {
            if (payload.salt === salt) readerKey = key;
            else if (password) readerKey = await derive(password, payload.salt);
            else throw new SessionExpired();
          }
          remote = await open(payload, readerKey);
        } else if (response.status !== 304) throw Error();
        if (
          revision !== expected ||
          closed ||
          document.querySelector("dialog[open]")
        )
          throw Error();
        const sentLocal = data;
        const next = state.parse(reconcile(base, sentLocal, remote));
        if (!same(next, remote)) {
          const payload = await seal(next, remoteCipher.key, remoteCipher.salt);
          if (revision !== expected || closed) throw Error();
          const result = await request(
            JSON.stringify({ revision: version ?? null, payload }),
          );
          if (result.status === 409) continue;
          if (result.status === 413) throw Error("Diário acima de 32 MB.");
          if (!result.ok) throw Error();
          version = z
            .string()
            .uuid()
            .parse((await result.json()).revision);
          if (closed) throw Error();
          const localOnly = same(sentLocal, next);
          if (
            localOnly ||
            revision !== expected ||
            document.querySelector("dialog[open]")
          ) {
            // A successful PUT remains our common ancestor even when another
            // edit is in progress. Never replace the newer local journal.
            // If the PUT merged remote edits, fetch them again before applying
            // them to the UI, with our submitted local state as the merge base.
            const snapshot =
              localOnly && payload.salt === salt
                ? payload
                : await seal(sentLocal, key, salt);
            const etag = localOnly ? version : undefined;
            await db.transaction("rw", vault, async () => {
              const current = await vault.get("owner");
              if (closed || !current || current.revision !== revision)
                throw Error();
              await vault.put({
                ...current,
                base: snapshot,
                remoteRevision: etag,
              });
            });
            base = sentLocal;
            hasBase = true;
            remoteRevision = etag;
            if (!localOnly) throw Error();
          }
        }
        if (
          revision !== expected ||
          closed ||
          document.querySelector("dialog[open]")
        )
          throw Error();
        if (version && version !== remoteRevision) await persist(next, version);
        return data;
      }
      throw Error();
    },
  };
  try {
    if (navigator.onLine || !old) await login();
  } catch (err) {
    if (err instanceof SessionExpired) throw err;
    if (!saved && !(err instanceof TypeError || err instanceof DOMException))
      throw err;
    if (!old) throw Error("Conecte-se ao servidor para o primeiro acesso.");
  }
  if (saved && !(await store.isCurrent())) throw new SessionExpired();
  return { data, store };
}
export const hasLocal = () => vault.get("owner").then(Boolean);
const legacy = z.object({
  version: z.literal(1),
  entries: z.array(
    z.object({
      id,
      substance: text,
      day: z.iso.date(),
      hour: text,
      amount: text,
      value: z.number().nonnegative().optional(),
      unit: text.optional(),
      estimate: z.boolean().optional(),
      deviation: z.number().nonnegative().optional(),
      endTime: when.optional(),
      delay: z.number().min(0).max(4).optional(),
      consumer: text.optional(),
      notes: text,
    }),
  ),
});
export async function decodeBackup(raw: string, password: string) {
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed.experiences))
    return state.parse(nativeJournal(parsed));
  if (parsed.version === 1) {
    const experiences = legacy
      .parse(parsed)
      .entries.map(({ day, hour, ...item }) => ({
        id: item.id,
        title: "",
        favorite: false,
        notes: "",
        updatedAt: new Date().toISOString(),
        records: [{ ...item, time: day + "T" + hour, route: "" }],
      }));
    return state.parse({
      experiences,
      theme: "auto",
      favorites: [],
      deleted: {},
    });
  }
  const sealed = envelope.parse(parsed);
  return open(sealed, await derive(password, sealed.salt));
}
export function merge(current: Journal, incoming: Journal) {
  const ids = new Set(current.experiences.map((e) => e.id));
  const fresh = incoming.experiences.filter((e) => {
    if (ids.has(e.id) || Object.hasOwn(current.deleted, e.id)) return false;
    ids.add(e.id);
    return true;
  });
  return {
    ...current,
    sprays: { ...incoming.sprays, ...current.sprays },
    units: { ...incoming.units, ...current.units },
    profiles: { ...incoming.profiles, ...current.profiles },
    settings: current.settings ?? incoming.settings,
    experiences: [...current.experiences, ...fresh],
    theme: current.experiences.length ? current.theme : incoming.theme,
    favorites: Array.from(
      new Set([...current.favorites, ...incoming.favorites]),
    ),
  };
}
