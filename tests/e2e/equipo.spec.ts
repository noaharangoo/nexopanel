import { expect, test } from "@playwright/test";
import { addProduct, newBusiness, PASSWORD, register, setRate, uniqueEmail, visitor } from "./helpers";

test("un empleado invitado trabaja con permisos limitados y no ve costos", async ({ browser }) => {
  const owner = await visitor(browser);
  await newBusiness(owner.page, "Dueña", "Equipo Store");
  await setRate(owner.page, "1500");
  const d = await addProduct(owner.page, "1060 diamantes", "15000", "7777");
  await d.getByRole("button", { name: "Crear producto" }).click();
  await expect(d).toBeHidden();

  const email = uniqueEmail("empleado");
  await owner.page.goto("/panel/configuracion/equipo");
  await owner.page.getByRole("button", { name: "Invitar" }).click();
  await owner.page.getByRole("dialog").getByLabel("Correo").fill(email);
  await owner.page.getByRole("button", { name: "Crear invitación" }).click();
  const link = await owner.page.getByLabel("Enlace de invitación").inputValue();

  const staff = await visitor(browser);
  await staff.page.goto(link);
  await register(staff.page, "Empleado", email);
  await staff.page.getByRole("button", { name: "Sumarme al equipo" }).click();
  await staff.page.waitForURL("**/panel");

  await staff.page.goto("/panel/productos");
  await expect(staff.page.locator("table").getByText("1060 diamantes")).toBeVisible();
  expect(await staff.page.content()).not.toMatch(/7\.?777/);
  await staff.page.goto("/panel/pedidos/nuevo");
  await expect(staff.page.getByText("Ganancia estimada")).toHaveCount(0);
  expect(await staff.page.content()).not.toMatch(/7\.?777/);
  for (const path of ["proveedores", "actividad", "configuracion/equipo"]) {
    await staff.page.goto(`/panel/${path}`);
    await expect(staff.page.getByText(/Tu acceso no incluye/), path).toBeVisible();
  }
  expect((await staff.page.request.get("/api/export/negocio")).status()).toBe(403);
  expect(await (await staff.page.request.get("/api/export/pedidos")).text()).not.toContain("Ganancia");

  // Se le corta el acceso: la próxima navegación ya no muestra el negocio
  await owner.page.goto("/panel/configuracion/equipo");
  await owner.page.getByRole("listitem").filter({ hasText: email }).getByRole("button", { name: "Editar acceso" }).click();
  await owner.page.getByRole("switch", { name: /Acceso habilitado/ }).click();
  await owner.page.getByRole("button", { name: "Guardar acceso" }).click();
  await expect(owner.page.getByText("Suspendido")).toBeVisible();
  await staff.page.goto("/panel/productos");
  await expect(staff.page.getByText("1060 diamantes")).toHaveCount(0);
  expect(owner.errors).toEqual([]);
  expect(staff.errors).toEqual([]);
});

test("rutas protegidas, cierre de sesión e ingreso", async ({ browser }) => {
  const { page } = await visitor(browser);
  for (const path of ["/panel", "/panel/pedidos", "/panel/configuracion"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/ingresar/);
  }
  expect((await page.request.get("/api/export/pedidos", { maxRedirects: 0 })).status()).not.toBe(200);
  const email = await newBusiness(page, "Sol", "Sol Shop");
  await page.getByRole("button", { name: "Tu cuenta" }).click();
  await page.getByRole("menuitem", { name: /Cerrar sesión|Salir/ }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto("/panel");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("otra-clave-incorrecta");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "no coinciden" })).toBeVisible();
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/panel");
  await expect(page.getByText("Sol Shop").first()).toBeVisible();
});

test("un negocio no puede abrir el pedido de otro ni conociendo la dirección", async ({ browser }) => {
  const a = await visitor(browser), b = await visitor(browser);
  for (const v of [a, b]) { await v.page.goto("/"); await v.page.getByRole("button", { name: "Probar la demo" }).first().click(); await v.page.waitForURL("**/panel"); }
  await a.page.goto("/panel/pedidos");
  const href = await a.page.locator("tbody a").first().getAttribute("href");
  await b.page.goto(href!);
  await expect(b.page.getByText(/No lo encontramos/).first()).toBeVisible();
});
