import { randomBytes, scryptSync } from "node:crypto";
import { writeFileSync } from "node:fs";
const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^\S+@\S+\.\S+$/.test(email))
  throw Error("Informe o e-mail como argumento.");
const password = randomBytes(18).toString("base64url");
const salt = randomBytes(16).toString("hex");
const digest = scryptSync(password, salt, 64, {
  N: 131072,
  r: 8,
  p: 1,
  maxmem: 256 * 1024 * 1024,
}).toString("hex");
const opts = { mode: 0o600, flag: "wx" };
writeFileSync(
  "../../acesso-journal.local",
  "E-mail: " +
    email +
    "\nSenha: " +
    password +
    "\nGuarde no gerenciador de senhas e remova esta cópia.\n",
  opts,
);
writeFileSync(
  ".env.local",
  [
    "JOURNAL_EMAIL=" + email,
    "JOURNAL_HASH=" + salt + ":" + digest,
    "JOURNAL_SECRET=" + randomBytes(32).toString("hex"),
    "",
  ].join("\n"),
  opts,
);
