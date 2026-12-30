import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { addProduct, choose, newBusiness, setRate, visitor } from "./helpers";

test("de la cuenta nueva a la entrega: vender, cobrar, entregar y seguir", async ({ browser }) => {
  const { page, errors } = await visitor(browser);
  await newBusiness(page, "Ana", "Ana Recargas");
  await expect(page.getByText("Modo demo")).toHaveCount(0);

  await setRate(page, "1.500");

  // Producto con imagen y costo en dólares
  const d = await addProduct(page, "520 diamantes", "8.000", "4");
  await d.getByLabel("Moneda").nth(1).selectOption("USD");
  await expect(d.getByText("25 %")).toBeVisible();
  await d.getByLabel("Imagen del producto").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: readFileSync("tests/e2e/foto.png") });
  await expect(d.getByRole("button", { name: "Cambiar imagen" })).toBeVisible();
  await d.getByRole("button", { name: "Crear producto" }).click();
  await expect(d).toBeHidden();
  const thumb = page.locator("main table img").first();
  await expect(thumb).toBeVisible();
  await expect.poll(() => thumb.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

  // Pedido: sin datos obligatorios no se crea
  await page.goto("/panel/pedidos/nuevo");
  await page.getByRole("button", { name: "Crear pedido" }).click();
  await expect(page.getByText("Revisá los campos marcados.")).toBeVisible();
  await choose(page, "Producto", /520 diamantes/);
  await choose(page, "Cliente", /Agregar a "Juli"/, "Juli");
  await page.getByLabel("WhatsApp").fill("+54 9 11 2345-6789");
  await page.getByLabel("ID de jugador").fill("123456789");
  await page.getByLabel("Cantidad").fill("2");
  await expect(page.getByRole("complementary", { name: "Resumen" }).getByText(/\$\s16\.000/)).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Resumen" }).getByText(/^\$\s4\.000$/)).toBeVisible();
  await page.getByRole("button", { name: "Crear pedido" }).click();
  await page.waitForURL(/\/panel\/pedidos\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("NX-");

  // Mensaje de WhatsApp: enlace oficial con el texto listo
  const wa = await page.getByRole("link", { name: /Abrir en WhatsApp/ }).getAttribute("href");
  expect(wa).toMatch(/^https:\/\/wa\.me\/5491123456789\?text=/);
  expect(decodeURIComponent(wa!)).toContain("Hola Juli");

  // El pago exige confirmación explícita
  await expect(page.getByRole("button", { name: "Marcar entregado" })).toHaveCount(0);
  await page.getByRole("button", { name: "Verificar pago" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Confirmar pago" })).toBeDisabled();
  await dialog.getByLabel("Referencia del pago").fill("OP-555");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Confirmar pago" }).click();
  await expect(dialog).toBeHidden();

  // El comprador lo sigue desde otro navegador, sin cuenta
  const track = await page.getByRole("link", { name: "Abrir seguimiento" }).getAttribute("href");
  const buyer = await visitor(browser);
  await buyer.page.goto(track!);
  await expect(buyer.page.getByText(/520 diamantes/).first()).toBeVisible();
  const html = await buyer.page.content();
  for (const secret of ["123456789", "OP-555", "16.000", "12.000", "Juli", "5491123456789"]) expect(html, secret).not.toContain(secret);

  await page.getByRole("button", { name: "Pasar a en proceso" }).click();
  await page.getByRole("button", { name: "Marcar entregado" }).click();
  await expect(page.getByRole("button", { name: "Marcar entregado" })).toHaveCount(0);
  await buyer.page.reload();
  await expect(buyer.page.getByText(/entregad/i).first()).toBeVisible();

  // Observación, historial y panel de ventas
  await page.getByLabel("Nueva observación").fill("Entregado sin problemas");
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(page.locator("main").getByText("Entregado sin problemas")).toBeVisible();
  await page.goto("/panel");
  await expect(page.locator("main").getByText(/\$\s16\.000/).first()).toBeVisible();
  await expect(page.locator("main").getByText(/\$\s4\.000/).first()).toBeVisible();

  // Exportaciones
  const csv = await page.request.get("/api/export/pedidos");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("520 diamantes");
  const backup = await (await page.request.get("/api/export/negocio")).json();
  expect(JSON.stringify(backup)).toContain("Ana Recargas");
  expect(errors).toEqual([]);
  expect(buyer.errors).toEqual([]);
});

test("buscar, filtrar, editar y cancelar pedidos en la demo", async ({ browser }) => {
  const { page, errors } = await visitor(browser);
  await page.goto("/");
  await page.getByRole("button", { name: "Probar la demo" }).first().click();
  await page.waitForURL("**/panel");
  await expect(page.getByText("Modo demo")).toBeVisible();

  await page.goto("/panel/pedidos?estado=pending_payment");
  await expect(page.locator("tbody tr")).toHaveCount(4);
  const link = page.locator("tbody a").first();
  const code = (await link.textContent())!.match(/NX-\d+/)![0];

  // Búsqueda global por número
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Número de pedido/).fill(code);
  await page.getByRole("option", { name: new RegExp(code) }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(code);

  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Precio de venta").fill("12345");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.waitForURL(/pedidos\/[0-9a-f-]{36}$/);
  await expect(page.locator("main").getByText(/12\.345|24\.690/).first()).toBeVisible();

  await page.getByRole("button", { name: "Más acciones" }).click();
  await page.getByRole("menuitem", { name: "Cancelar pedido" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar pedido" }).click();
  await expect(page.locator("main").getByText("Cancelado").first()).toBeVisible();

  await page.goto("/panel/pedidos?q=no-existe-este-pedido");
  await expect(page.locator("tbody tr")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("productos, clientes y proveedores: crear, duplicar, modificar y eliminar", async ({ browser }) => {
  const { page, errors } = await visitor(browser);
  await newBusiness(page, "Leo", "Leo Digital");
  const d = await addProduct(page, "Pase mensual", "5000", "3000");
  await d.getByRole("button", { name: "Crear producto" }).click();
  await expect(d).toBeHidden();
  const more = () => page.locator("table").getByRole("button", { name: /^Acciones de/ }).first().click();
  await more();
  await page.getByRole("menuitem", { name: "Duplicar" }).click();
  await expect(page.locator("table").getByText(/Pase mensual \(copia\)/)).toBeVisible();
  await more();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
  await page.getByRole("dialog").or(page.getByRole("alertdialog")).getByRole("button", { name: /Eliminar/ }).click();
  await expect(page.locator("table").getByRole("button", { name: /^Acciones de/ })).toHaveCount(1);

  for (const [path, add, name] of [["clientes", /cliente/i, "Mora"], ["proveedores", /proveedor/i, "Mayorista Sur"]] as const) {
    await page.goto(`/panel/${path}`);
    await page.locator("main").getByRole("button", { name: add }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Nombre/).fill(name);
    await dialog.getByRole("button", { name: /^(Crear|Guardar|Agregar)/ }).click();
    await expect(dialog).toBeHidden();
    await page.goto(`/panel/${path}`);
    await page.locator("main").getByRole("link", { name: new RegExp(name) }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
  }
  expect(errors).toEqual([]);
});
