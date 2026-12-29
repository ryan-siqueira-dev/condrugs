import postgres from "postgres";
import ca from "./_ca.js";
import { createHmac, randomBytes } from "node:crypto";
import {
  idleSeconds,
  readCookie,
  valid,
  setCookie,
  digest,
} from "./_cookies.js";

let pool;
export function database() {
  if (!process.env.DATABASE_URL) throw Error("Missing database configuration");
  return (pool ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 2,
    ssl: { ca, rejectUnauthorized: true },
    idle_timeout: 10,
    connect_timeout: 6,
  }));
}
const fingerprint = (value) =>
  createHmac("sha256", process.env.JOURNAL_SECRET).update(value).digest("hex");
export async function isRevoked(value) {
  const sql = database();
  return (
    (
      await sql`select 1 from condrugs.revoked where digest=${fingerprint(value)} and expires>${Date.now()}`
    ).length > 0
  );
}
export function sessions(req) {
  const sql = database();
  const client = fingerprint(
    req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress,
  );
  const expiry = () => Date.now() + idleSeconds * 1000;
  return {
    client,
    isRevoked,
    async limited() {
      const now = Date.now();
      await sql`delete from condrugs.attempts where expires <= ${now}`;
      const [row] =
        await sql`insert into condrugs.attempts values(${client},${now + 60000},1) on conflict(digest) do update set hits=condrugs.attempts.hits+1 returning hits`;
      return row.hits > 10;
    },
    async reset() {
      const [row] =
        await sql`select payload::json->>'salt' as salt from condrugs.journal where id=1`;
      this.salt = row.salt;
      await sql`delete from condrugs.attempts where digest=${client}`;
    },
    async revoke(value) {
      await sql`delete from condrugs.revoked where expires<=${Date.now()}`;
      await sql`insert into condrugs.revoked values(${fingerprint(value)},${value.split(".")[0]}) on conflict do nothing`;
    },
    async enroll(req, res, device) {
      if (!valid(device)) return false;
      const cookie = randomBytes(32).toString("base64url");
      await sql`delete from condrugs.devices where expires<=${Date.now()}`;
      await sql`insert into condrugs.devices values(${digest(cookie, device)},${expiry()})`;
      setCookie(req, res, cookie);
      return true;
    },
    async renew(req, res, device) {
      const cookie = readCookie(req);
      if (!valid(cookie) || !valid(device)) return false;
      const result =
        await sql`update condrugs.devices set expires=${expiry()} where digest=${digest(cookie, device)} and expires>${Date.now()}`;
      if (!result.count) return false;
      setCookie(req, res, cookie);
      return true;
    },
    async forget(req, res) {
      const cookie = readCookie(req),
        device = req.headers["x-journal-device"];
      if (!valid(cookie) || !valid(device)) return;
      await sql`delete from condrugs.devices where digest=${digest(cookie, device)}`;
      setCookie(req, res, "");
    },
  };
}
