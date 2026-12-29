import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  readFileSync,
  mkdirSync,
  readdirSync,
  renameSync,
  unlinkSync,
  existsSync,
} from "node:fs";
import { extname } from "node:path";
import session, { authorized } from "./api/_session.js";
import { deviceSessions } from "./api/_devices.js";

process.umask(0o077);
const dir = process.env.DATA_DIR || "/data";
const backups = dir + "/backups";
mkdirSync(backups, { recursive: true });
const db = new DatabaseSync(dir + "/journal.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY CHECK(id=1), revision TEXT NOT NULL, payload TEXT NOT NULL)",
);
const read = db.prepare("SELECT revision, payload FROM journal WHERE id=1");
const devices = deviceSessions(
  dir,
  JSON.parse(read.get()?.payload ?? "{}").salt,
);
const create = db.prepare("INSERT OR IGNORE INTO journal VALUES (1, ?, ?)");
const update = db.prepare(
  "UPDATE journal SET revision=?,payload=? WHERE id=1 AND revision=?",
);

function snapshot() {
  if (!read.get()) return;
  const today = new Date().toISOString().slice(0, 10);
  const path = backups + "/" + today + ".sqlite";
  if (!existsSync(path)) {
    const tmp = path + ".tmp";
    if (existsSync(tmp)) unlinkSync(tmp);
    db.prepare("VACUUM INTO ?").run(tmp);
    const copy = new DatabaseSync(tmp, { readOnly: true });
    try {
      if (
        copy.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
        copy.prepare("SELECT revision FROM journal").get()?.revision !==
          read.get().revision
      )
        throw Error("Backup inválido");
    } finally {
      copy.close();
    }
    renameSync(tmp, path);
  }
  for (const file of readdirSync(backups)) {
    if (
      /^\d{4}-\d\d-\d\d\.sqlite$/.test(file) &&
      Date.parse(today) - Date.parse(file.slice(0, 10)) >= 30 * 86400000
    )
      unlinkSync(backups + "/" + file);
  }
}
let backupOK = true;
function checkBackup() {
  try {
    snapshot();
    backupOK = true;
  } catch (e) {
    backupOK = false;
    console.error("Falha no backup", e.code);
  }
}
checkBackup();
setInterval(checkBackup, 3600000).unref();

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain",
};
const headers = JSON.parse(readFileSync("vercel.json", "utf8")).headers[0]
  .headers;
const valid = (value, length) =>
  typeof value === "string" &&
  value.length === length &&
  /^[a-zA-Z0-9+/]+=*$/.test(value);
const server = createServer(async (req, res) => {
  const end = (code, data) => {
    res.statusCode = code;
    if (data !== undefined) res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  try {
    for (const { key, value } of headers) res.setHeader(key, value);
    res.setHeader("Cache-Control", "no-store");
    const path = new URL(req.url, "http://localhost").pathname;
    if (path === "/health") return end(backupOK ? 204 : 503);
    if (path === "/api/session") return await session(req, res, devices);
    if (path === "/api/journal") {
      if (!authorized(req)) return end(401);
      // Older clients strip unknown properties from encrypted records.
      if (req.headers["x-journal-schema"] !== "4") return end(426);
      if (req.method === "GET") {
        const row = read.get();
        if (!row) return end(204);
        if (req.headers["if-none-match"] === '"' + row.revision + '"')
          return end(304);
        return end(200, {
          revision: row.revision,
          payload: JSON.parse(row.payload),
        });
      }
      if (req.method !== "PUT" || req.headers["x-journal"] !== "1")
        return end(403);
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 32 * 1024 * 1024) return end(413);
      }
      const { revision, payload } = JSON.parse(raw);
      if (
        !(revision === null || typeof revision === "string") ||
        payload?.version !== 2 ||
        !valid(payload.salt, 24) ||
        !valid(payload.iv, 16) ||
        typeof payload.cipher !== "string" ||
        payload.cipher.length < 24 ||
        !valid(payload.cipher, payload.cipher.length)
      )
        return end(400);
      const next = randomUUID();
      const encoded = JSON.stringify({
        version: 2,
        salt: payload.salt,
        iv: payload.iv,
        cipher: payload.cipher,
      });
      const result =
        revision === null
          ? create.run(next, encoded)
          : update.run(next, encoded, revision);
      if (!result.changes) return end(409);
      devices.salt = payload.salt;
      if (revision === null) checkBackup();
      return end(200, { revision: next });
    }
    if (!["GET", "HEAD"].includes(req.method)) return end(405);
    const file = path === "/" ? "/index.html" : path;
    if (
      !/^\/(assets\/)?[\w.-]+$/.test(file) ||
      !Object.hasOwn(types, extname(file))
    )
      return end(404);
    const content = readFileSync("dist" + file);
    res.setHeader("Content-Type", types[extname(file)]);
    res.setHeader(
      "Cache-Control",
      file.startsWith("/assets/")
        ? "public,max-age=31536000,immutable"
        : "no-cache",
    );
    res.end(content);
  } catch (e) {
    if (e.code === "ENOENT") return end(404);
    if (e instanceof SyntaxError) return end(400);
    console.error("Falha no servidor", e.code);
    end(500);
  }
}).listen(Number(process.env.PORT || 4188), process.env.HOST || "0.0.0.0", () =>
  process.send?.(server.address().port),
);
