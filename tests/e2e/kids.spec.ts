import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.context().setExtraHTTPHeaders({
    "x-nf-client-connection-ip": `203.0.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}`,
  });
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await page.getByLabel("Correo electrónico").fill("paula.robles@example.test");
  await page.getByLabel("Contraseña", { exact: true }).fill("FamiliaRobles2026!");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Familia Robles" })).toBeVisible();
}

test("requires adult setup before accepting child PINs on a new browser", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByRole("link", { name: "Niño", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pide ayuda a un adulto" })).toBeVisible();
  await expect(page.locator("input[name=pin]")).toHaveCount(0);
  await expect(page.getByLabel("Correo del adulto")).toBeVisible();
  await expect(page.getByLabel("Contraseña del adulto")).toBeVisible();
  await page.getByRole("link", { name: "Acceso para adultos" }).click();
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
});

test("first access authorizes a family only after a correct PIN and never opens adult access", async ({
  page,
}) => {
  await page.context().clearCookies();
  await page.context().setExtraHTTPHeaders({
    "x-nf-client-connection-ip": `203.0.${Math.floor(Math.random() * 250) + 1}.41`,
  });
  await page.goto("/kids");
  await page.getByLabel("Correo del adulto").fill("paula.robles@example.test");
  await page.getByLabel("Contraseña del adulto").fill("FamiliaRobles2026!");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: /Leo/ }).click();
  const cookies = async () => (await page.context().cookies()).map((c) => c.name);
  expect(await cookies()).toContain("kt_child_setup");
  expect(await cookies()).not.toContain("kt_child_device");
  await page.getByLabel("PIN", { exact: true }).fill("2468");
  await page.getByRole("button", { name: "Entrar en mi perfil" }).click();
  await expect(page).toHaveURL(/\/kids\/home$/);
  expect(await cookies()).not.toContain("kt_child_setup");
  expect(await cookies()).toContain("kt_child_device");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login\?redirectTo=/);
});

test("hands the browser to a child without retaining adult access", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Perfiles infantiles" }).click();
  await expect(page.getByRole("heading", { name: "Perfiles infantiles" })).toBeVisible();
  await expect(page.getByText("Leo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver a la familia" })).toBeVisible();
  await page.getByRole("link", { name: /Leo/ }).click();
  await page.getByRole("link", { name: "Volver a perfiles infantiles" }).click();

  await page.getByRole("link", { name: "Configurar modo infantil" }).click();
  await page.getByRole("link", { name: /En otro dispositivo/ }).click();
  await expect(page.getByRole("button", { name: "Copiar enlace" })).toBeVisible();
  await expect(page.locator("a[href$='?setup=here']")).toHaveCount(1);
  await page.getByRole("link", { name: "Cambiar de dispositivo" }).click();
  await page.getByRole("link", { name: /En este dispositivo/ }).click();
  await page.getByLabel("Nombre del dispositivo").fill("Navegador E2E");
  await page.getByRole("button", { name: "Activar el modo infantil aquí" }).click();
  await expect(page).toHaveURL(/\/kids$/);
  await expect(page.getByRole("heading", { name: "¿Quién va a entrar?" })).toBeVisible();

  await page.goto("/app");
  await expect(page).toHaveURL(/\/login\?redirectTo=/);
  await page.getByRole("link", { name: "Niño", exact: true }).click();
  await page.getByRole("link", { name: /Leo/ }).click();
  for (const digit of "2468") {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
  await page.getByRole("button", { name: "Entrar en mi perfil" }).click();
  await expect(page).toHaveURL(/\/kids\/home$/);
  await expect(page.getByRole("heading", { name: /Leo, tu espacio está listo/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cambiar de perfil" })).toBeVisible();
  await page.getByRole("link", { name: "Mi saldo" }).click();
  await expect(page.getByRole("heading", { name: "Mi saldo" })).toBeVisible();
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login\?redirectTo=/);
});
