import { chromium, webkit, expect } from "@playwright/test";
import { fixture } from "./fixture.mjs";
import { rmSync } from "node:fs";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const browser = await engine.launch({
    executablePath: mobile ? process.env.WEBKIT_PATH : process.env.CHROME_PATH,
  });
  const { dir, email, password, start } = fixture(),
    server = await start();
  try {
    const p = await browser.newPage({
      viewport: { width: mobile ? 375 : 1100, height: 812 },
      isMobile: mobile,
      hasTouch: mobile,
      serviceWorkers: "block",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    let tiles = 0;
    await p.route("https://tile.openstreetmap.org/**", (route) => {
      tiles++;
      return route.abort();
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const snap = async (name) => {
      assert(
        await p.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open]"),
          ].every((e) => e.scrollWidth <= e.clientWidth + 1),
        ),
        name,
      );
      await p.screenshot({
        path: "/tmp/condrugs-" + engine.name() + "-" + name + ".png",
        animations: "disabled",
      });
    };
    await p.goto(server.url);
    await p.locator("[name=email]").fill(email);
    await p.locator("[name=password]").fill(password);
    await click("Entrar");
    await p.getByText("Sincronizado", { exact: true }).waitFor();
    await snap("welcome");
    await click("Entendi");
    await click("Ajustes");
    await field("Bloqueio temporário").selectOption("10");
    await click("Compartilhar aplicativo");
    await click("App Store");
    await expect(p.locator(".qr svg")).toHaveCount(1);
    await expect(p.locator("dialog a")).toHaveAttribute(
      "href",
      /apps.apple.com/,
    );
    await snap("qr");
    await click("Fechar");
    await click("Perguntas frequentes");
    await p.locator("dialog summary").first().click();
    await click("Fechar");
    await click("Unidades personalizadas");
    await click("＋ Nova unidade");
    for (const [k, v] of [
      ["Nome", "Amostra"],
      ["Substância", "Cafeína"],
      ["Singular", "item"],
      ["Plural", "itens"],
      ["Unidade de base", "mg"],
      ["Valor por unidade", "3"],
    ])
      await field(k).fill(v);
    await field("Via").selectOption("oral");
    await snap("unit");
    await click("Salvar unidade");
    await p.getByRole("button", { name: /^Amostra/ }).click();
    await click("Arquivar");
    await p.getByRole("button", { name: /^Amostra/ }).click();
    await click("Desarquivar");
    await click("Fechar");
    await p
      .getByRole("button", { name: "Modo detalhado" })
      .click({ clickCount: 3 });
    await click("Diário");
    await p.goto(server.url + "/#new");
    await p.getByRole("searchbox").fill("Cafeína");
    await click("Cafeína");
    await click("Ver interações");
    await click("Escolher via");
    await field("Via").selectOption("oral");
    await click("Continuar");
    await field("Medida").selectOption({ label: "Amostra" });
    await field("Quantidade").fill("2");
    await click("Próximo");
    await p.getByPlaceholder("Usar a data").fill("Exemplo");
    assert.equal(tiles, 0);
    await click("Abrir mapa online");
    await p.locator(".location-map").click();
    await expect.poll(() => tiles).toBeGreaterThan(0);
    await click("Salvar registro");
    await expect(p.locator(".amount")).toHaveText("6 mg");
    await p.getByText("Original · 2 itens").waitFor();
    await click("Editar");
    await click("Avaliação geral");
    await field("Avaliação").selectOption("+++");
    await click("Salvar experiência");
    await p.getByText("Geral · Avaliação").waitFor();
    await p
      .locator("main")
      .getByRole("button", { name: "Diário", exact: true })
      .click();
    await p.locator(".diary-activity").click();
    await expect(p.locator(".amount")).toHaveText("6 mg");
    await click("Ajustes");
    await p.goto(server.url + "/#search");
    await expect(p.getByPlaceholder("Buscar experiências")).toBeVisible();
    await p.goto(server.url + "/#latest");
    await expect(p.locator(".amount")).toHaveText("6 mg");
    await click("Estatísticas");
    await click("Tolerância");
    await click("90 d");
    await click("＋ Registro temporário");
    await field("Substância").selectOption("Caffeine");
    await click("Adicionar ao gráfico");
    await expect(p.locator(".tolerance")).toHaveCount(1);
    await snap("tolerance");
    await click("Segurança");
    await click("Calculadora de spray");
    await click("＋ Novo spray");
    await field("Nome").fill("Teste");
    await field("Volume (mL)").fill("2");
    await field("Acionamentos").fill("10");
    await click("Salvar spray");
    await field("Massa por acionamento (mg)").fill("2");
    await field("Volume (mL)").fill("3");
    await p.getByText("30 mg", { exact: true }).waitFor();
    await click("Fechar");
    await click("Serviços de análise");
    await expect(p.locator("dialog a").first()).toBeVisible();
    await click("Fechar");
    await click("Ajustes");
    await p
      .getByText("Sincronizado", { exact: true })
      .first()
      .waitFor({ timeout: 18000 });
    await p.reload();
    await click("Ajustes");
    await expect(field("Bloqueio temporário")).toHaveValue("10");
    await click("Unidades personalizadas");
    await p.getByRole("button", { name: /^Amostra/ }).waitFor();
    assert.deepEqual(errors, []);
    console.log(engine.name(), "paridade ok");
  } finally {
    await browser.close();
    await server.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}
