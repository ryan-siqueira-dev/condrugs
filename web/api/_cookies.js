import { createHmac } from "node:crypto";
// Keep device grants out of journal snapshots. Restoring a journal must not
// restore login rights for browsers the owner has since disconnected.
const idleSeconds = 180 * 86400;
const cookieName = "journal_device";
const readCookie = (req) =>
  req.headers.cookie
    ?.split(/;\s*/)
    .find((part) => part.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
const valid = (s) => typeof s === "string" && /^[a-zA-Z0-9_-]{43}$/.test(s);

function setCookie(req, res, value) {
  const loopback = /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(
    req.headers.host ?? "",
  );
  res.setHeader(
    "Set-Cookie",
    cookieName +
      "=" +
      value +
      "; Path=/api/session; Max-Age=" +
      (value ? idleSeconds : 0) +
      "; HttpOnly; SameSite=Strict" +
      (loopback ? "" : "; Secure"),
  );
}

// A cookie alone cannot authorize another service hosted on a different
// port of the same machine. The second random value is scoped to this origin.
function digest(cookie, device) {
  const { JOURNAL_EMAIL, JOURNAL_HASH, JOURNAL_SECRET } = process.env;
  return createHmac("sha256", JOURNAL_SECRET)
    .update(JSON.stringify([JOURNAL_EMAIL, JOURNAL_HASH, cookie, device]))
    .digest("hex");
}

export { idleSeconds, readCookie, valid, setCookie, digest };
