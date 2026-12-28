import { chromium, webkit, expect } from "@playwright/test";
import { fixture } from "./fixture.mjs";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";

const base = new Date(2026, 10, 29, 8).getTime();
const sample = {
  substanceCompanions: [
    { substanceName: "Caffeine", color: "ORANGE" },
    { substanceName: "Melatonin", color: "TEAL" },
    { substanceName: "Nicotine", color: "PURPLE" },
  ],
  experiences: Array.from({ length: 42 }, (_, i) => {
    const time = base - i * i * 13000000;
    const records = i
      ? [["Melatonin", "Caffeine", "Nicotine"][i % 3]]
      : ["Caffeine", "Caffeine", "Melatonin", "Melatonin"];
    return {
      creationDate: time,
      title:
        [
          "Trilha ao nascer do sol",
          "Uma noite perto da lareira",
          "A primeira geada",
          "Uma noite no cinema",
          "Jantar com um bom livro",
          "Chuva batendo nas janelas",
          "Sábado na feira",
          "Manhã de domingo",
          "No parque",
        ][i] ?? "Diário " + i,
      ingestions: records.map((substanceName, j) => ({
        time: time + j * 4200000,
        substanceName,
        units: "mg",
        dose: 1,
        administrationRoute: "ORAL",
      })),
    };
  }),
};
for (const engine of [webkit, chromium]) {
  const mobile = engine === webkit;
  const { dir, email, password, start } = fixture();
  const server = await start();
  const browser = await engine.launch({
    executablePath: mobile ? process.env.WEBKIT_PATH : process.env.CHROME_PATH,
  });
  try {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1366, height: 900 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const check = async (name) => {
      const x = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        innerWidth,
      ]);
      assert(x[0] <= x[1], name + " " + x);
      await page.screenshot({
        path: "/tmp/condrugs-" + engine.name() + "-" + name + ".png",
        animations: "disabled",
      });
    };
    await page.clock.setFixedTime(new Date(2026, 11, 23, 12));
    await page.goto(server.url);
    await page.locator("[name=email]").fill(email);
    await page.locator("[name=password]").fill(password);
    await click("Entrar");
    await page.getByText("Sincronizado", { exact: true }).waitFor();
    await click("Ajustes");
    const heights = page.getByLabel("Alturas independentes");
    await heights.click();
    await expect(heights).toBeChecked();
    await page.locator("input[type=file]").setInputFiles({
      name: "ios.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(sample)),
    });
    await click("Importar");
    await page.getByText("Experiências adicionadas: 42").waitFor();
    await click("Diário");
    await check("diario");
    await page.getByText(sample.experiences[0].title).click();
    assert.equal(await page.locator(".plot circle").count(), 4);
    await check("curvas");
    await page.locator(".plot svg").click();
    await page.locator(".cursor").waitFor();
    await page.locator(".phases-at").waitFor();
    await click("Duração e limites da estimativa");
    await page.getByRole("slider").press("ArrowRight");
    await check("duracao");
    await click("Fechar");
    await page.locator(".intake").first().click();
    const quantity = page.getByLabel("Quantidade", { exact: true });
    await expect(quantity).toHaveValue("1");
    await expect(quantity).toBeFocused();
    await quantity.clear();
    await expect(page.getByPlaceholder("Dose pura")).toBeVisible();
    await check("dose");
    await quantity.fill("2");
    await click("Próximo");
    await click("Salvar registro");
    await page.getByText("3 mg", { exact: true }).waitFor();
    await page.locator(".intake").first().click();
    await click("Próximo");
    page.once("dialog", (d) => d.accept());
    await click("Excluir registro");
    await expect(page.locator(".plot circle")).toHaveCount(3);
    await click("Estatísticas");
    await page.getByText("Minhas estatísticas").waitFor();
    await page
      .locator(".recharts-bar-rectangle")
      .first()
      .waitFor({ state: "attached" });
    await check("stats");
    await click("Dosagem");
    await click("14 d");
    await click("Tolerância");
    await click("Buscar");
    await page.getByRole("searchbox").fill("geada");
    await expect(page.locator(".journal-row")).toHaveCount(1);
    await click("Calendário");
    await check("calendar");
    await click("Mostrar todas as datas");
    await click("Buscar");
    await page.getByText(sample.experiences[0].title).click();
    if (mobile) {
      await page.emulateMedia({ colorScheme: "dark" });
      for (const width of [320, 375, 430]) {
        await page.setViewportSize({ width, height: 812 });
        await check("dark-" + width);
        await page.locator(".intake").first().click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("status")).toContainText(/limiar/i);
        assert(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
        const unit = dialog.getByLabel("Unidade", { exact: true });
        assert(
          await unit.evaluate(
            (input) => input.scrollWidth <= input.clientWidth,
          ),
        );
        await check("dose-dark-" + width);
        await unit.fill("mg/kg of body weight");
        assert(
          await unit.evaluate(
            (input) => input.scrollWidth <= input.clientWidth,
          ),
        );
        await click("Cancelar");
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "native import, timeline, edit, delete, filters, layout ok",
    );
  } finally {
    await browser.close();
    await server.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}
