import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { randomBytes, scryptSync } from "node:crypto";

export function fixture() {
  const dir = mkdtempSync(tmpdir() + "/journal-test-");
  const email = "test@localhost.test",
    password = randomBytes(16).toString("hex");
  const hash = scryptSync(password, "test", 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 256 * 1024 * 1024,
  }).toString("hex");
  const secret = randomBytes(32).toString("hex");
  async function start(portNumber = "0") {
    const child = fork("server.mjs", [], {
      env: {
        ...process.env,
        PORT: portNumber,
        HOST: "127.0.0.1",
        DATA_DIR: dir,
        JOURNAL_EMAIL: email,
        JOURNAL_HASH: "test:" + hash,
        JOURNAL_SECRET: secret,
      },
    });
    const [port] = await once(child, "message");
    return {
      url: "http://127.0.0.1:" + port,
      async stop() {
        if (child.killed) return;
        const exit = once(child, "exit");
        child.kill();
        await exit;
      },
    };
  }
  return { dir, email, password, start };
}
