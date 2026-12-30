import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";

const sans = localFont({
  src: [
    { path: "../../node_modules/@fontsource-variable/funnel-sans/files/funnel-sans-latin-wght-normal.woff2", style: "normal" },
  ],
  weight: "300 800", variable: "--font-funnel-sans", display: "swap",
});
const display = localFont({
  src: "../../node_modules/@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2",
  weight: "300 800", variable: "--font-funnel-display", display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "NexoPanel · Control para vendedores digitales", template: "%s · NexoPanel" },
  description: "Pedidos, clientes, proveedores y ganancias reales de tu negocio de productos digitales, en un solo panel.",
  applicationName: "NexoPanel",
  openGraph: {
    type: "website", locale: "es_AR", siteName: "NexoPanel", title: "NexoPanel · Control para vendedores digitales",
    description: "Pedidos, clientes, proveedores y ganancias reales de tu negocio de productos digitales, en un solo panel.",
    images: [{ url: "/capturas/panel.webp", width: 2880, height: 1800, alt: "Panel de NexoPanel con ventas, ganancias y pedidos" }],
  },
};
export const viewport: Viewport = { themeColor: "#0a0c13", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${sans.variable} ${display.variable}`}>
      <body>
        {children}
        <Toaster
          theme="dark" position="bottom-right" offset={20} mobileOffset={{ bottom: 84 }}
          toastOptions={{ style: { background: "var(--color-raised)", border: "1px solid var(--color-line-2)", color: "var(--color-fg)", fontFamily: "var(--font-sans)", fontSize: "0.8438rem" } }}
        />
      </body>
    </html>
  );
}
