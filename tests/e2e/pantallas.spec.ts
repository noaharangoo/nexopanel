import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { visitor } from "./helpers";

const PUBLIC = ["/", "/ingresar", "/registro"];
const PANEL = ["", "?periodo=12m", "/pedidos", "/pedidos/nuevo", "/productos", "/clientes", "/proveedores", "/calculadora", "/actividad", "/configuracion", "/configuracion/equipo", "/configuracion/catalogo", "/configuracion/mensajes", "/configuracion/cuenta"];

for (const [name, options] of Object.entries({
  escritorio: { viewport: { width: 1360, height: 850 } },
  celular: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
})) {
  test(`todas las pantallas en ${name}: sin errores, desbordes ni fallas de accesibilidad`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, errors } = await visitor(browser, options);
    const problems: string[] = [];
    const check = async (path: string) => {
      const r = await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first(), path).toBeVisible();
      await page.waitForLoadState("networkidle");
      if (!r?.ok()) problems.push(`${path}: HTTP ${r?.status()}`);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (extra > 0) problems.push(`${path}: desborda ${extra}px`);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of axe.violations) problems.push(`${path}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target} ${v.nodes[0].failureSummary?.split("\n")[1]?.trim()}`);
    };
    for (const p of PUBLIC) await check(p);
    await page.goto("/");
    await page.getByRole("button", { name: "Probar la demo" }).first().click();
    await page.waitForURL("**/panel");
    for (const p of PANEL) await check(`/panel${p}`);
    for (const list of ["pedidos", "clientes", "proveedores"]) {
      await page.goto(`/panel/${list}`);
      const href = await page.locator(`main a[href^="/panel/${list}/"]:not([href$="nuevo"]):visible`).first().getAttribute("href");
      await check(href!);
      if (list === "pedidos") { await check((await page.getByRole("link", { name: "Abrir seguimiento" }).getAttribute("href"))!); await check(`${href}/editar`); }
    }
    expect(problems).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("páginas inexistentes y encabezados de seguridad", async ({ page }) => {
  expect((await page.goto("/no-existe"))!.status()).toBe(404);
  await page.goto("/seguimiento/00000000000000000000000000000000");
  await expect(page.getByText(/no encontramos|no existe|no es válido/i).first()).toBeVisible();
  const h = (await page.request.get("/")).headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});
