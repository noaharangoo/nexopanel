import { defineConfig, devices } from "@playwright/test";

/**
 * Sin BASE_URL levanta la aplicación ya compilada con una base local vacía.
 * Con BASE_URL prueba un servidor que ya esté corriendo (por ejemplo, conectado a Supabase).
 */
const port = 3210;
const baseURL = process.env.BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires", screenshot: "only-on-failure", actionTimeout: 10_000, navigationTimeout: 20_000 },
  projects: [{ name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 850 } } }],
  webServer: process.env.BASE_URL ? undefined : {
    command: `rm -rf .data-e2e && npx next start -p ${port}`,
    url: `${baseURL}/api/health`,
    env: { NEXOPANEL_DATA_DIR: ".data-e2e", PORT: String(port) },
    timeout: 60_000,
  },
});
