import { chromium, webkit, expect } from "@playwright/test";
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
      await button("Nova experiência").waitFor();
    };
    const snap = async (name) => {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        animations: "disabled",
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
    // Delay delivery to the app, including when a service worker controls the page.
    await page.evaluate(() => {
      const original = window.fetch.bind(window);
      const gate = new Promise((resolve) => {
        window.releaseFirstPut = resolve;
      });
      window.fetch = async (...args) => {
        const response = await original(...args);
        if (
          args[0] === "/api/journal" &&
          args[1]?.method === "PUT" &&
          response.ok
        ) {
          window.fetch = original;
          window.firstPutSeen = true;
          await gate;
        }
        return response;
      };
    });
    const add = async (first, time) => {
      await tap(first ? "Nova experiência" : "Adicionar registro");
      await page.getByRole("searchbox").fill("Cafeína");
      await tap("Cafeína");
      const dialog = page.getByRole("dialog");
      const route = dialog.getByLabel("Via", { exact: true });
      const quantity = dialog.getByLabel("Quantidade", { exact: true });
      const status = dialog.getByRole("status");
      await route.selectOption("oral");
      await tap("Continuar");
      if (first) {
        await expect(
          dialog.getByRole("heading", { name: "Dose", exact: true }),
        ).toBeVisible();
        await expect(quantity).toHaveValue("");
        for (const label of ["Limiar", "Leve", "Comum", "Forte", "Pesada"])
          await expect(dialog.getByText(label, { exact: true })).toBeVisible();
        await expect(quantity).toBeFocused();
        await quantity.fill("1,2,3");
        await tap("Próximo");
        await expect(dialog.getByRole("alert")).toBeVisible();
        await quantity.fill("49,5");
        await expect(status).toContainText(/leve/i);
        const unit = dialog.getByLabel("Unidade", { exact: true });
        await unit.fill("porção");
        await expect(status).toContainText("apenas em mg");
        await expect(dialog.getByText("Leve", { exact: true })).toHaveCount(0);
        await unit.fill("mg");
        await quantity.fill("50");
        await expect(status).toContainText(/comum.*50.*150.*mg/i);
        await tap("Voltar");
        await route.selectOption("insufflated");
        await tap("Continuar");
        await expect(quantity).toHaveValue("50");
        await expect(status).toContainText(/forte.*40.*80.*mg/i);
        await tap("Voltar");
        await route.selectOption("oral");
        await tap("Continuar");
        await expect(status).toContainText(/comum/i);
      }
      if (!first) {
        await expect(quantity).toHaveValue("");
        await dialog.locator(".dose-history summary").click();
        await tap("Copiar quantidade");
        await expect(quantity).toHaveValue("10");
      }
      await quantity.fill("10");
      await expect(status).toContainText(/leve/i);
      await tap("Próximo");
      if (first)
        await page.getByPlaceholder("Usar a data").fill("Experiência teste");
      await page.getByLabel("Início", { exact: true }).fill(time);
      await tap("Salvar registro");
      await button("Editar").waitFor();
    };
    await add(true, "2026-03-10T23:00");
    await page.waitForFunction(() => window.firstPutSeen);
    await add(false, "2026-03-11T00:00");
    await page.evaluate(() => window.releaseFirstPut());
    // Closing the previous sync effect may leave its status unchanged.
    await expect
      .poll(
        async () => {
          await page.evaluate(() => window.dispatchEvent(new Event("online")));
          return page.locator(".sync-status").innerText();
        },
        { timeout: 10000 },
      )
      .toBe("Sincronizado");
    await expect(page.getByText(/Há versões diferentes/)).toHaveCount(0);
    await see("Dose acumulada");
    await see("20 mg");
    await tap("Duração e limites da estimativa");
    await see("Efeitos residuais");
    await tap("Fechar");
    await tap("Editar");
    await page
      .getByPlaceholder("Notas da experiência")
      .fill("Notas privadas únicas");
    await page.getByPlaceholder("Nome do local").fill("Local fictício");
    await tap("Nota com horário");
    await page.getByPlaceholder("Nota com horário").fill("Nota cronometrada");
    await tap("Avaliação");
    await page.getByLabel("Avaliação", { exact: true }).selectOption("++");
    await snap("form");
    await tap("Salvar experiência");
    await see("Notas privadas únicas");
    await page
      .locator("main button")
      .filter({ hasText: "Nota cronometrada" })
      .waitFor();
    await page
      .locator("main section")
      .filter({ hasText: "Local fictício" })
      .waitFor();
    await snap("detail");
    await tap("Favoritar experiência");
    await page
      .locator("main")
      .getByRole("button", { name: "Diário", exact: true })
      .click();
    await snap("diary");
    await tap("Estatísticas");
    await see("Minhas estatísticas");
    await tap("Anos");
    await snap("stats");
    await tap("Tolerância");
    await see("Tolerância estimada");
    await tap("Ajustes");
    await button("Modo detalhado").click({ clickCount: 3 });
    await tap("Substâncias");
    await page.getByPlaceholder("Nome ou sinônimo").fill("caffeine");
    await page
      .locator("main section button")
      .filter({ hasText: "Cafeína" })
      .first()
      .click();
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
    await page
      .getByRole("checkbox", { name: "Manter conectado neste aparelho" })
      .uncheck();
    await fill("password", password);
    await tap("Desbloquear offline");
    await see("Experiência teste");
    await page.getByText("Experiência teste").click();
    await see("Notas privadas únicas");
    await page
      .locator("main button")
      .filter({ hasText: "Nota cronometrada" })
      .waitFor();
    await page
      .locator("main section")
      .filter({ hasText: "Local fictício" })
      .waitFor();
    await see("20 mg");
    await page.locator(".intake").first().click();
    const dose = page.getByRole("dialog");
    await expect(dose.getByRole("status")).toContainText(/leve/i);
    await dose.getByLabel("Quantidade", { exact: true }).fill("50");
    await expect(dose.getByRole("status")).toContainText(/comum/i);
    await tap("Cancelar");
    await see("20 mg");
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
    await button("Nova experiência").waitFor();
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
