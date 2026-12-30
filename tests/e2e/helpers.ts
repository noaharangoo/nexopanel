import { type Browser, expect, type Page } from "@playwright/test";

export const PASSWORD = "clave-de-prueba-2026";
/** Cada prueba simula otra conexión para no agotar entre todas el límite por IP. */
const ip = () => Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join(".");

export async function visitor(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ ...options, extraHTTPHeaders: { "x-forwarded-for": ip() } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && !/status of (403|404)/.test(m.text())) errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  return { page, errors, context };
}

export const uniqueEmail = (name: string) => `${name}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}@prueba.test`;

export async function register(page: Page, name: string, email: string) {
  await page.getByLabel("Tu nombre").fill(name);
  if (await page.getByLabel("Correo").isEditable()) await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
}

export async function newBusiness(page: Page, name: string, shop: string) {
  const email = uniqueEmail("titular");
  await page.goto("/registro");
  await register(page, name, email);
  await page.waitForURL("**/empezar");
  await page.getByLabel("Nombre del negocio").fill(shop);
  await page.getByRole("button", { name: "Abrir mi panel" }).click();
  await page.waitForURL("**/panel");
  return email;
}

export async function setRate(page: Page, value: string) {
  await page.goto("/panel/calculadora");
  await page.getByLabel(/^Valor en ARS/).fill(value);
  await page.getByRole("button", { name: "Guardar cotización" }).click();
  await expect(page.getByText(/1 USD = 1\.500 ARS/).first()).toBeVisible();
}

export async function addProduct(page: Page, name: string, price: string, cost: string) {
  await page.goto("/panel/productos");
  await page.locator("main").getByRole("button", { name: /(Nuevo|Agregar) producto/ }).first().click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Nombre").fill(name);
  await d.getByLabel("Categoría").selectOption({ label: "Free Fire" });
  await d.getByLabel("Precio de venta").fill(price);
  await d.getByLabel("Costo del proveedor").fill(cost);
  return d;
}

export async function choose(page: Page, field: string, option: string | RegExp, search?: string) {
  await page.getByRole("combobox", { name: field }).click();
  if (search) await page.locator("[cmdk-input]").fill(search);
  await page.getByRole("option", { name: option }).click();
}
