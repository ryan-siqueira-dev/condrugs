import { chromium, webkit } from "@playwright/test";
import { readFileSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
const { dir, email, password, start } = fixture();
let server = await start();
const browsers = [];
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).click();
const see = (p, t) => p.getByText(t, { exact: true }).first().waitFor();
async function client(engine) {
  const mobile = engine === webkit;
  const b = await engine.launch({
    executablePath: mobile ? process.env.WEBKIT_PATH : process.env.CHROME_PATH,
  });
  browsers.push(b);
  const p = await b.newPage({
    serviceWorkers: "block",
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  p.setDefaultTimeout(17500);
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto(server.url);
  await p.locator("[name=email]").fill(email);
  await p.locator("[name=password]").fill(password);
  await button(p, "Entrar");
  await see(p, "Sincronizado");
  return p;
}
async function edit(p, note) {
  await button(p, "Editar");
  await p.getByPlaceholder("Notas da experiência").fill(note);
  await button(p, "Salvar experiência");
  await see(p, note);
}
try {
  assert.equal((await fetch(server.url + "/api/journal")).status, 401);
  const login = await fetch(server.url + "/api/session", {
    method: "POST",
    headers: { "X-Journal": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 204);
  const headers = {
    Authorization: "Bearer " + login.headers.get("x-journal-token"),
    "X-Journal": "1",
  };
  for (const method of ["GET", "PUT"]) {
    assert.equal(
      (
        await fetch(server.url + "/api/journal", {
          method,
          headers: { ...headers, "X-Journal-Schema": "3" },
        })
      ).status,
      426,
    );
    assert.equal(
      (await fetch(server.url + "/api/journal", { method, headers })).status,
      426,
    );
  }
  console.log("cliente antigo impedido de sobrescrever dados");
  const a = await client(chromium);
  await button(a, "Nova experiência");
  await a.getByRole("searchbox").fill("Exemplo");
  await button(a, "Criar “Exemplo”");
  await button(a, "Continuar");
  await a.getByLabel("Quantidade", { exact: true }).fill("2,5");
  await a.getByLabel("Unidade", { exact: true }).fill("porções");
  await a.getByRole("checkbox", { name: /estimativa/i }).check();
  await a.getByLabel(/Margem/).fill("0,5");
  await button(a, "Próximo");
  await a.getByPlaceholder("Usar a data").fill("Teste de sincronização");
  await button(a, "Salvar registro");
  await see(a, "Sincronizado");
  const b = await client(webkit);
  await b.getByText("Teste de sincronização", { exact: true }).first().click();
  await see(b, "2,5 ± 0,5 porções");
  await edit(b, "Enviado pelo celular");
  await see(b, "Sincronizado");
  await a.reload();
  await see(a, "Sincronizado");
  await a.getByText("Teste de sincronização", { exact: true }).first().click();
  await see(a, "Enviado pelo celular");
  console.log("PC → WebKit → PC após reabertura sem senha ok");
  // Reject API calls in the page too. WebKit may still reach localhost in offline mode.
  await b.evaluate(() => {
    window.originalFetch = window.fetch;
    window.fetch = () => Promise.reject(new TypeError("offline"));
  });
  await b.context().setOffline(true);
  await edit(b, "Edição offline");
  await b
    .locator(".sync-status")
    .filter({ hasText: /salvo neste aparelho/i })
    .waitFor();
  await edit(a, "Edição concorrente");
  await see(a, "Sincronizado");
  assert.equal(await b.locator(".note").innerText(), "Edição offline");
  await b.evaluate(() => {
    window.fetch = window.originalFetch;
  });
  await b.context().setOffline(false);
  await see(b, "Sincronizado");
  await b
    .locator("main")
    .getByRole("button", { name: "Diário", exact: true })
    .click();
  await see(b, "Revisar · Teste de sincronização");
  await b
    .getByText("Revisar · Teste de sincronização", { exact: true })
    .click();
  const notes = [
    await b.locator(".note").innerText(),
    await a.locator(".note").innerText(),
  ];
  assert.deepEqual(notes.sort(), ["Edição concorrente", "Edição offline"]);
  await a
    .locator("main")
    .getByRole("button", { name: "Diário", exact: true })
    .click();
  await see(a, "Revisar · Teste de sincronização");
  console.log("conflito offline preservado");
  b.once("dialog", (d) => d.accept());
  await button(b, "Excluir experiência");
  await see(b, "Sincronizado");
  await a
    .getByText("Revisar · Teste de sincronização", { exact: true })
    .waitFor({ state: "detached" });
  console.log("exclusão propagada");
  await server.stop();
  const [backup] = readdirSync(dir + "/backups");
  assert(backup.endsWith(".sqlite"));
  assert(!readFileSync(dir + "/journal.sqlite").includes("Edição concorrente"));
  copyFileSync(dir + "/backups/" + backup, dir + "/journal.sqlite");
  server = await start();
  const restored = await client(chromium);
  await see(restored, "Teste de sincronização");
  console.log("restauração do SQLite ok");
} finally {
  for (const browser of browsers) await browser.close();
  await server.stop();
  rmSync(dir, { recursive: true, force: true });
}
