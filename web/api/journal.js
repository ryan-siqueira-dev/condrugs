import { authorized, token } from "./_session.js";
import { database, isRevoked } from "./_db.js";
import { randomUUID } from "node:crypto";
const valid = (s, n) =>
  typeof s === "string" && s.length === n && /^[a-zA-Z0-9+/]+=*$/.test(s);
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  function end(status, data) {
    res.statusCode = status;
    if (data) res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  }
  try {
    if (!authorized(req) || (await isRevoked(token(req)))) return end(401);
    if (req.headers["x-journal-schema"] !== "4") return end(426);
    const sql = database();
    if (req.method === "GET") {
      const [row] =
        await sql`select revision,payload from condrugs.journal where id=1`;
      if (!row) return end(503);
      if (req.headers["if-none-match"] === '"' + row.revision + '"')
        return end(304);
      return end(200, {
        revision: row.revision,
        payload: JSON.parse(row.payload),
      });
    }
    if (req.method !== "PUT" || req.headers["x-journal"] !== "1")
      return end(403);
    const { revision, payload } =
      (typeof req.body === "string" ? JSON.parse(req.body) : req.body) ?? {};
    if (revision === null) return end(409);
    if (
      typeof revision !== "string" ||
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
    if (encoded.length > 4 * 1024 * 1024) return end(413);
    const result =
      await sql`update condrugs.journal set revision=${next},payload=${encoded} where id=1 and revision::text=${revision} and payload::json->>'salt'=${payload.salt}`;
    return result.count ? end(200, { revision: next }) : end(409);
  } catch (err) {
    return end(err instanceof SyntaxError ? 400 : 503);
  }
}
