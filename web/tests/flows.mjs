import { chromium, webkit } from "@playwright/test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";
import { rmSync } from "node:fs";
for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const browser = await engine.launch({
    executablePath: mobile ? process.env.WEBKIT_PATH : process.env.CHROME_PATH,
  });
  const { dir, email, password, start } = fixture();
  const server = await start();
  const url = server.url;
  try {
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 375, height: 812 }
        : { width: 1280, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    let page = await context.newPage();
    const errors = [];
    function setup() {
      page.setDefaultTimeout(16000);
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("response", (res) => {
        if (res.url().endsWith("/api/session"))
          console.log("session", res.status());
      });
    }
    setup();
    const button = (name) => page.getByRole("button", { name, exact: true });
    const tap = (name) => button(name).click();
    const fill = (name, value) =>
      page.locator("[name=" + name + "]").fill(value);
    const see = async (text) =>
      page.getByText(text, { exact: true }).first().waitFor();
    const login = async () => {
      await fill("email", email);
      await fill("password", password);
      await tap("Entrar");
      await see("Nova experiência");
    };
    const snap = async (name) => {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        path: "/tmp/journal-" + engine.name() + "-" + name + ".png",
      });
    };
    await page.goto(url);
    assert.equal(new URL(page.url()).origin, url);
    await see("Entrar");
    await snap("login");
    await fill("email", email);
    await fill("password", "invalid");
    await tap("Entrar");
    await see("E-mail ou senha incorretos.");
    await login();
    await see("Sincronizado");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await tap("Nova experiência");
    await page.getByPlaceholder("Usar a data").fill("Experiência teste");
    await page.getByPlaceholder("Nome", { exact: true }).fill("Caffeine");
    await tap("Adicionar registro");
    await page.getByPlaceholder("Nome", { exact: true }).last().fill("Teste");
    await page
      .getByPlaceholder("Notas da experiência")
      .fill("Notas privadas únicas");
    await snap("form");
    await tap("Salvar experiência");
    await see("Notas privadas únicas");
    await snap("detail");
    await tap("Favoritar experiência");
    await page.locator("main").getByText("Diário").click();
    await snap("diary");
    await tap("Estatísticas");
    await see("Frequência por substância");
    await snap("stats");
    await tap("Substâncias");
    await page.getByPlaceholder("Nome ou sinônimo").fill("caffeine");
    await page.locator("main section button").first().click();
    await tap("Adicionar aos favoritos");
    await tap("Fechar");
    await tap("Segurança");
    await see("Ajuda no Brasil");
    await tap("Ajustes");
    const downloading = page.waitForEvent("download");
    await tap("Exportar backup criptografado");
    const path = await (await downloading).path();
    const raw = readFileSync(path, "utf8");
    assert(JSON.parse(raw).cipher && !raw.includes("Notas privadas únicas"));
    const dbrow = await page.evaluate(
      async () =>
        new Promise((resolve) => {
          const req = indexedDB.open("journal-private");
          req.onsuccess = () => {
            const q = req.result
              .transaction("vault")
              .objectStore("vault")
              .get("owner");
            q.onsuccess = () => resolve(JSON.stringify(q.result));
          };
        }),
    );
    assert(
      !dbrow.includes("Caffeine") && !dbrow.includes("Notas privadas únicas"),
    );
    await tap("Bloquear diário");
    await see("Entrar");
    await context.setOffline(true);
    await page.close();
    page = await context.newPage();
    setup();
    await page.goto(url);
    assert.equal(new URL(page.url()).origin, url);
    await see("Desbloquear offline");
    await fill("password", password);
    await tap("Desbloquear offline");
    await see("Experiência teste");
    await page.getByText("Experiência teste").click();
    await see("Notas privadas únicas");
    await tap("Editar");
    await page.getByPlaceholder("Notas da experiência").fill("Editado");
    await tap("Salvar experiência");
    await see("Editado");
    await context.setOffline(false);
    await tap("Ajustes");
    await page.locator("[type=file]").setInputFiles(path);
    await fill("password", password);
    await tap("Importar");
    await see("Experiências adicionadas: 0");
    const json = JSON.stringify({
      version: 1,
      entries: [
        {
          id: "a",
          substance: "Exemplo legado",
          day: "2025-06-01",
          hour: "12:35",
          amount: "",
          notes: "",
        },
      ],
    });
    await page.locator("[type=file]").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(json),
    });
    await tap("Importar");
    await see("Experiências adicionadas: 1");
    await tap("Diário");
    await see("Exemplo legado");
    await page.getByText("Exemplo legado").click();
    page.once("dialog", (d) => d.accept());
    await tap("Excluir experiência");
    await see("Nova experiência");
    await page.clock.install();
    await page.clock.fastForward(301000);
    await see("Entrar");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "ok");
  } finally {
    await browser.close();
    await server.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}
