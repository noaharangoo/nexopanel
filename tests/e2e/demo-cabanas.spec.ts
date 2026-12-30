import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { visitor } from "./helpers";

async function healthy(page: Page, where: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${where}: desborde`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${where}: ${v.id} ${v.nodes[0].target} ${v.nodes[0].failureSummary}`)).toEqual([]);
}

for (const [name, options] of Object.entries({
  escritorio: { viewport: { width: 1360, height: 850 } },
  celular: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
})) {
  test(`demo de cabañas en ${name}: pedir, confirmar y evitar la doble reserva`, async ({ browser }) => {
    const { page, errors } = await visitor(browser, options);
    await page.goto("/demo/cabanas?para=Caba%C3%B1as%20de%20Prueba%3Cb%3E");
    await expect(page.getByText("Demostración preparada para Cabañas de Prueba<b>.")).toBeVisible();
    await expect(page.getByText("3 cabañas libres por 3 noches.")).toBeVisible();
    await expect(page.locator(".village .lit")).toHaveCount(3);
    await healthy(page, "huésped");

    await page.getByRole("button", { name: "Reservar Tala" }).click();
    await expect(page.getByLabel("Tu nombre")).toBeInViewport();
    await page.getByLabel("Tu nombre").fill("Ana Gómez");
    await page.getByLabel("Tu WhatsApp").fill("11 5555 5555");
    await healthy(page, "ficha");
    await page.getByRole("button", { name: "Pedir la reserva" }).click();
    await expect(page.getByRole("heading", { name: "Recibimos tu pedido" })).toBeVisible();
    await page.getByRole("button", { name: "Verlo como dueño" }).click();

    const row = (who: string) => page.locator(".requests li", { hasText: who });
    await row("Ana Gómez").getByRole("button", { name: /confirmar/ }).click();
    await expect(page.getByText("Reserva de Ana Gómez confirmada.")).toBeVisible();
    await row("Martín Roldán").getByRole("button", { name: /confirmar/ }).click();
    await expect(page.getByText(/para evitar una doble reserva/)).toBeVisible();
    await expect(row("Martín Roldán")).toBeVisible();
    await healthy(page, "panel");

    await page.getByLabel("Algarrobo", { exact: true }).fill("90000");
    await page.reload();
    await expect(page.getByText("2 cabañas libres por 3 noches.")).toBeVisible();
    await expect(page.locator(".units").getByText("$ 90.000")).toBeVisible();
    await expect(page.locator(".units").getByText("Ocupada en esas fechas.")).toHaveCount(2);
    expect(errors).toEqual([]);
  });
}

test("demo de cabañas: saltar la animación, ver la ficha y equipar la habitación", async ({ browser }) => {
  const { page, errors } = await visitor(browser, { viewport: { width: 390, height: 780 }, hasTouch: true, reducedMotion: "reduce" });
  await page.goto("/demo/cabanas");
  await expect(page.locator(".stage[data-ready]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Saltar" })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Saltar" }).click();
  await expect(page.getByRole("button", { name: "Saltar" })).toBeHidden();
  await page.locator(".book").getByLabel("Personas").selectOption("4");
  await expect(page.getByRole("button", { name: "Algarrobo Hasta 2" })).toBeVisible();
  await page.getByRole("button", { name: "Molle Libre" }).click();

  const sheet = page.getByRole("dialog", { name: "Molle" });
  await expect(sheet.locator(".photos img")).toHaveCount(4);
  await expect(sheet.locator(".reviews li")).toHaveCount(3);
  await expect(sheet.getByText("Armando la habitación…")).toBeHidden();
  const tub = sheet.getByRole("button", { name: "Hidromasaje" });
  await expect(tub).toHaveAttribute("aria-pressed", "false");
  await tub.click();
  await expect(tub).toHaveAttribute("aria-pressed", "true");
  await sheet.getByLabel("Personas").selectOption("5");
  await expect(sheet.getByRole("button", { name: "Pedir la reserva" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  await page.getByRole("button", { name: /^Panel del dueño/ }).click();
  await page.getByRole("group", { name: "Elegir cabaña" }).getByRole("button", { name: "Molle" }).click();
  await expect(page.getByRole("button", { name: "Hidromasaje" })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("demo de cabañas sin WebGL: quedan las fotos y se puede reservar", async ({ browser }) => {
  const { page } = await visitor(browser, { viewport: { width: 360, height: 740 } });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto("/demo/cabanas");
  await expect(page.getByRole("heading", { name: "Cabañas del Arroyo" })).toBeVisible();
  await page.getByRole("button", { name: "Ver Tala" }).click();
  await expect(page.getByText("Este navegador no puede mostrar la habitación en 3D.")).toBeVisible();
  await page.locator(".bar").getByRole("button", { name: "Reservar" }).click();
  await page.getByLabel("Tu nombre").fill("Ana Gómez");
  await page.getByLabel("Tu WhatsApp").fill("11 5555 5555");
  await page.getByRole("button", { name: "Pedir la reserva" }).click();
  await expect(page.getByRole("heading", { name: "Recibimos tu pedido" })).toBeInViewport();
});
