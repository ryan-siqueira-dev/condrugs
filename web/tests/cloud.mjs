// Run locally with DATABASE_URL pointing at a seeded ConDrugs database.
// No production login credentials are used. A stale PUT must never write.
import { randomBytes, scryptSync } from "node:crypto";
import assert from "node:assert/strict";
import session from "../api/session.js";
import journal from "../api/journal.js";
import { database } from "../api/_db.js";
const random = () => randomBytes(32).toString("base64url");
const password = random(),
  email = "fixture@example.invalid",
  device = random(),
  salt = random();
Object.assign(process.env, {
  JOURNAL_SECRET: random(),
  JOURNAL_EMAIL: email,
  JOURNAL_HASH:
    salt +
    ":" +
    scryptSync(password, salt, 64, {
      N: 131072,
      r: 8,
      p: 1,
      maxmem: 256 * 1024 * 1024,
    }).toString("hex"),
});
const headers = {
  "x-journal": "1",
  "x-journal-schema": "4",
  host: "localhost",
};
async function call(handler, method, expected, body) {
  const res = {
    setHeader(k, v) {
      this[k] = v;
    },
    end(data) {
      this.data = data && JSON.parse(data);
    },
  };
  await handler(
    { headers, method, body, socket: { remoteAddress: "127.0.0.1" } },
    res,
  );
  assert.equal(res.statusCode, expected, method + " " + handler.name);
  return res;
}
try {
  await call(journal, "GET", 401);
  const login = await call(session, "POST", 204, { email, password, device });
  assert.equal(login["X-Journal-Remembered"], "1");
  headers.cookie = login["Set-Cookie"].split(";")[0];
  const renew = await call(session, "POST", 204, { device });
  headers.authorization = "Bearer " + renew["X-Journal-Token"];
  const { revision, payload } = (await call(journal, "GET", 200)).data;
  assert.ok(payload.salt === login["X-Journal-Salt"]);
  headers["if-none-match"] = '"' + revision + '"';
  await call(journal, "GET", 304);
  await call(journal, "PUT", 409, { revision: "stale", payload });
  headers["x-journal-device"] = device;
  await call(session, "DELETE", 204);
  await call(journal, "GET", 401);
  await call(session, "POST", 401, { device });
  console.log("OK: login, renew, GET, 304, stale PUT, logout, revocation");
} finally {
  await database().end();
}
