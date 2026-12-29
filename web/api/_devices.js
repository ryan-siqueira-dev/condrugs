import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

import {
  idleSeconds,
  readCookie,
  valid,
  setCookie,
  digest,
} from "./_cookies.js";
export function deviceSessions(dir, existingSalt) {
  const db = new DatabaseSync(dir + "/devices.sqlite");
  db.exec(
    "CREATE TABLE IF NOT EXISTS devices (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)",
  );
  // Every writer must keep the remote encryption salt stable. This lets
  // a remembered browser discard the password after deriving its AES keys.
  db.exec(
    "CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, salt TEXT NOT NULL)",
  );
  db.prepare("INSERT OR IGNORE INTO settings VALUES(1, ?)").run(
    randomBytes(16).toString("base64"),
  );
  const salt =
    existingSalt ??
    db.prepare("SELECT salt FROM settings WHERE id=1").get().salt;
  const issue = db.prepare("INSERT INTO devices VALUES (?,?)");
  const renew = db.prepare(
    "UPDATE devices SET expires=? WHERE digest=? AND expires>?",
  );
  const remove = db.prepare("DELETE FROM devices WHERE digest=?");
  const prune = db.prepare("DELETE FROM devices WHERE expires<=?");
  prune.run(Date.now());
  return {
    salt,
    enroll(req, res, device) {
      if (!valid(device)) return false;
      const cookie = randomBytes(32).toString("base64url");
      prune.run(Date.now());
      issue.run(digest(cookie, device), Date.now() + idleSeconds * 1000);
      setCookie(req, res, cookie);
      return true;
    },
    renew(req, res, device) {
      const cookie = readCookie(req);
      if (!valid(cookie) || !valid(device)) return false;
      const now = Date.now();
      if (
        !renew.run(now + idleSeconds * 1000, digest(cookie, device), now)
          .changes
      )
        return false;
      setCookie(req, res, cookie);
      return true;
    },
    forget(req, res) {
      const cookie = readCookie(req),
        device = req.headers["x-journal-device"];
      if (!valid(cookie) || !valid(device)) return;
      if (remove.run(digest(cookie, device)).changes) setCookie(req, res, "");
    },
  };
}
