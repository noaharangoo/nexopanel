// Regenera las capturas de la portada a partir de la aplicación en modo demo.
// Uso: npm run build && npm start   y en otra terminal: npm run capturas
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const out = new URL("../public/capturas/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "es-AR", reducedMotion: "reduce" });
const page = await context.newPage();
const save = async (p, name) => sharp(await p.screenshot()).webp({ quality: 82 }).toFile(`${out}${name}.webp`);
const open = async (p, path) => { await p.goto(base + path); await p.waitForLoadState("networkidle"); await p.mouse.move(0, 0); await p.waitForTimeout(400); };

await open(page, "/ingresar");
await page.getByRole("button", { name: /demo/i }).click();
await page.waitForURL("**/panel");
await open(page, "/panel?periodo=90d");
await save(page, "panel");
await open(page, "/panel/pedidos?estado=processing");
const order = await page.locator("table a").first().getAttribute("href");
await open(page, order);
const tracking = await page.getByRole("link", { name: "Abrir seguimiento" }).getAttribute("href");
await save(page, "pedido");
await open(page, "/panel/calculadora");
await page.getByRole("combobox").first().click();
await page.getByRole("option", { name: /520 diamantes/ }).click();
await page.getByLabel("Medio de pago").selectOption({ label: "Billetera virtual" });
await save(page, "calculadora");
const mobile = await context.newPage();
await mobile.setViewportSize({ width: 390, height: 800 });
await open(mobile, order);
await save(mobile, "movil-pedido");
await open(mobile, tracking);
await save(mobile, "movil-seguimiento");
await browser.close();
console.log("Capturas guardadas en public/capturas");
