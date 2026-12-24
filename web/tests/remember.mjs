import { chromium, webkit, expect } from "@playwright/test";
import { fixture } from "./fixture.mjs";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";

for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const { dir, email, password, start } = fixture();
  let server = await start();
  const browser = await engine.launch({
    executablePath: mobile ? process.env.WEBKIT_PATH : process.env.CHROME_PATH,
  });
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 375, height: 812 }
      : { width: 1280, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  context.setDefaultTimeout(10000);
  const errors = [];
  let logins = 0;
  let refreshes = 0;
  let device;
  context.on("request", (r) => {
    if (r.url() !== server.url + "/api/session" || r.method() !== "POST")
      return;
    const body = r.postDataJSON();
    if (body.password) logins++;
    else if (body.device) refreshes++;
    device = body.device;
  });
  const open = async () => {
    const page = await context.newPage();
    page.on("pageerror", (err) => errors.push(err.message));
    await page.goto(server.url);
    return page;
  };
  const button = (p, name) => p.getByRole("button", { name, exact: true });
  const synced = (p) =>
    expect(p.locator(".sync-status")).toHaveText("Sincronizado", {
      timeout: 12000,
    });
  const login = async (page, remember) => {
    const choice = page.getByRole("checkbox", {
      name: "Manter conectado neste aparelho",
    });
    await expect(choice).toBeChecked();
    if (!remember) await choice.uncheck();
    await page.locator("[name=email]").fill(email);
    await page.locator("[name=password]").fill(password);
    await button(page, "Entrar").click();
    await synced(page);
  };
  try {
    let page = await open();
    await login(page, true);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const [cookie] = await context.cookies(server.url + "/api/session");
    assert(
      cookie.httpOnly && cookie.sameSite === "Strict" && cookie.expires > 0,
    );
    assert.equal(
      (await context.cookies(server.url + "/api/journal")).length,
      0,
    );
    assert(!(await page.evaluate(() => document.cookie)));
    const keyInfo = await page.evaluate(async () => {
      const db = await new Promise((resolve) => {
        const req = indexedDB.open("journal-private");
        req.onsuccess = () => resolve(req.result);
      });
      const row = await new Promise((resolve) => {
        const req = db
          .transaction("devices")
          .objectStore("devices")
          .get("current");
        req.onsuccess = () => resolve(req.result);
      });
      db.close();
      return {
        keys: [row.key, row.remote.key].map((key) => [
          key.algorithm.name,
          key.extractable,
        ]),
        saved: JSON.stringify(row),
        web: JSON.stringify([localStorage, sessionStorage]),
      };
    });
    assert.deepEqual(keyInfo.keys, [
      ["AES-GCM", false],
      ["AES-GCM", false],
    ]);
    assert(!keyInfo.saved.includes(password) && !keyInfo.saved.includes(email));
    assert(!keyInfo.web.includes(password) && !keyInfo.web.includes(device));
    await button(page, "Nova experiência").click();
    await page.getByRole("searchbox").fill("Exemplo local");
    await button(page, "Criar “Exemplo local”").click();
    await button(page, "Continuar").click();
    await page.getByPlaceholder("Usar a data").fill("Diário lembrado");
    await button(page, "Salvar registro").click();
    await synced(page);
    await page.clock.install();
    await page.clock.fastForward(301000);
    await expect(button(page, "Editar")).toBeVisible();
    await page.close();
    const port = new URL(server.url).port;
    await server.stop();
    server = await start(port);
    page = await open();
    await synced(page);
    await expect(page.getByText("Diário lembrado")).toBeVisible();
    assert.equal(logins, 1);
    assert(refreshes >= 1);
    await page.close();
    await context.setOffline(true);
    page = await open();
    await expect(page.getByText("Diário lembrado")).toBeVisible();
    await expect(page.locator(".sync-status")).toContainText("Offline");
    await context.setOffline(false);
    await synced(page);
    assert.equal(logins, 1);
    const other = await open();
    await synced(other);
    const before = await context.cookies(server.url + "/api/session");
    const previousDevice = device;
    const invalidPair = await fetch(server.url + "/api/session", {
      method: "POST",
      headers: {
        "X-Journal": "1",
        "Content-Type": "application/json",
        Cookie: before[0].name + "=" + before[0].value,
      },
      body: JSON.stringify({ device: "a".repeat(43) }),
    });
    assert.equal(invalidPair.status, 401);
    const end = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/session") && r.request().method() === "DELETE",
    );
    await button(page, "Ajustes").click();
    await button(page, "Bloquear diário").click();
    assert.equal((await end).status(), 204);
    await expect(button(page, "Entrar")).toBeVisible();
    await expect(button(other, "Entrar")).toBeVisible();
    await other.close();
    await page.reload();
    await expect(button(page, "Entrar")).toBeVisible();
    assert.equal(
      (await context.cookies(server.url + "/api/session")).length,
      0,
    );
    const revoked = await fetch(server.url + "/api/session", {
      method: "POST",
      headers: {
        "X-Journal": "1",
        "Content-Type": "application/json",
        Cookie: before[0].name + "=" + before[0].value,
      },
      body: JSON.stringify({ device: previousDevice }),
    });
    assert.equal(revoked.status, 401);
    await login(page, false);
    await page.reload();
    await expect(button(page, "Entrar")).toBeVisible();
    await login(page, true);
    await context.setOffline(true);
    await button(page, "Ajustes").click();
    await button(page, "Bloquear diário").click();
    await expect(button(page, "Desbloquear offline")).toBeVisible();
    await page.reload();
    await expect(button(page, "Desbloquear offline")).toBeVisible();
    await context.setOffline(false);
    await login(page, true);
    await context.clearCookies();
    await page.reload();
    await expect(button(page, "Entrar")).toBeVisible({ timeout: 12000 });
    await login(page, true);
    await expect(page.getByText("Diário lembrado")).toBeVisible();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "sessão persistente, reabertura offline, bloqueio em abas, revogação e sessão temporária ok",
    );
  } finally {
    await browser.close();
    await server.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}
