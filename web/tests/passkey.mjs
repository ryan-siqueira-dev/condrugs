import { chromium, expect } from "@playwright/test";
import { fixture } from "./fixture.mjs";
import { rmSync } from "node:fs";
const { start, email, password, dir } = fixture();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const server = await start();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const client = await page.context().newCDPSession(page);
  await client.send("WebAuthn.enable");
  await client.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      ctap2Version: "ctap2_1",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      hasPrf: true,
      automaticPresenceSimulation: true,
    },
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(server.url.replace("127.0.0.1", "localhost"));
  await page.fill("[name=email]", email);
  await page.fill("[name=password]", password);
  await click("Entrar");
  await expect(page.locator(".sync-status")).toHaveText("Sincronizado", {
    timeout: 12000,
  });
  await click("Entendi");
  await click("Ajustes");
  await page.getByText("Proteger com chave de acesso").click();
  await page.fill("[name=secret]", "incorreta");
  await click("Ativar chave de acesso");
  await expect(page.getByRole("alert")).toContainText(
    "Não foi possível ativar",
  );
  await page.fill("[name=secret]", password);
  await click("Ativar chave de acesso");
  await expect(page.getByText(/Chave de acesso ativa/)).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.clock.install();
  await page.clock.fastForward(301000);
  await expect(page.getByText("Desbloquear com chave de acesso")).toBeVisible();
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator(".app")).toHaveCount(0);
  await click("Desbloquear com chave de acesso");
  await click("Ajustes");
  await expect(page.getByText(/Chave de acesso ativa/)).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.locator(".sync-status")).toHaveText("Sincronizado", {
    timeout: 12000,
  });
  await click("Bloquear diário");
  await page.locator("[name=email]").waitFor();
  await page.reload();
  await page.locator("[name=email]").waitFor();
  await expect(page.getByText("Desbloquear com chave de acesso")).toHaveCount(
    0,
  );
  console.log("Chave de acesso, retomada offline e bloqueio passaram");
} finally {
  await browser.close();
  await server.stop();
  rmSync(dir, { recursive: true, force: true });
}
