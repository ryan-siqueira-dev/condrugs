import { randomBytes, createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
const attempts = new Map();
function same(a, b) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export default async function session(req, res, devices) {
  res.setHeader("Cache-Control", "private, no-store");
  function finish(status) {
    res.statusCode = status;
    res.end();
  }
  const {
    JOURNAL_EMAIL: email,
    JOURNAL_HASH: hash,
    JOURNAL_SECRET: secret,
  } = process.env;
  if (!email || !hash || !secret) return finish(503);
  if (req.method === "GET") return finish(authorized(req) ? 204 : 401);
  if (req.headers["x-journal"] !== "1") return finish(403);
  if (req.method === "DELETE") {
    devices?.forget?.(req, res);
    if (authorized(req))
      revoked.set(token(req), Number(token(req).split(".")[0]));
    return finish(204);
  }
  if (req.method !== "POST") return finish(405);
  const ip = req.socket.remoteAddress;
  const now = Date.now();
  for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  const rate = attempts.get(ip) || { until: now + 60000, count: 0 };
  attempts.set(ip, rate);
  if (++rate.count > 10) return finish(429);
  function grant() {
    attempts.delete(ip);
    if (devices?.salt) res.setHeader("X-Journal-Salt", devices.salt);
    const value = now + 300000 + "." + randomBytes(16).toString("hex");
    res.setHeader("X-Journal-Token", value + "." + sign(value));
    return finish(204);
  }
  try {
    let body = req.body;
    if (!body) {
      body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) return finish(413);
      }
    }
    if (typeof body === "string") body = JSON.parse(body);
    if (body.device && body.password === undefined) {
      if (!devices?.renew?.(req, res, body.device)) return finish(401);
      return grant();
    }
    if (typeof body.password !== "string" || body.password.length > 256)
      return finish(400);
    const [salt, digest] = hash.split(":");
    const test = await derive(body.password, salt, 64, {
      N: 131072,
      r: 8,
      p: 1,
      maxmem: 256 * 1024 * 1024,
    });
    if (!same(test.toString("hex"), digest) || body.email !== email)
      return finish(401);
    if (body.device && devices?.enroll?.(req, res, body.device))
      res.setHeader("X-Journal-Remembered", "1");
    return grant();
  } catch {
    return finish(400);
  }
}
const revoked = new Map();
const token = (req) => req.headers.authorization?.replace(/^Bearer /, "") || "";
const sign = (value) =>
  createHmac("sha256", process.env.JOURNAL_SECRET)
    .update(value)
    .digest("base64url");
export function authorized(req) {
  const now = Date.now();
  for (const [key, until] of revoked) if (until <= now) revoked.delete(key);
  const value = token(req);
  const [expires, nonce, sig, extra] = value.split(".");
  return (
    !!process.env.JOURNAL_SECRET &&
    extra === undefined &&
    !revoked.has(value) &&
    Number(expires) > now &&
    same(sig || "", sign(expires + "." + nonce))
  );
}
