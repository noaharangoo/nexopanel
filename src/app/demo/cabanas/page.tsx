import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { readParams, type SearchParams } from "@/lib/utils";
import { CabinDemo } from "./loader";
import "./cabanas.css";

const sans = localFont({
  src: "../../../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  weight: "400 700", variable: "--font-cab", display: "swap",
});

export const metadata: Metadata = {
  title: { absolute: "Demostración: web y reservas para cabañas" },
  description: "Ejemplo con datos inventados de una página con reservas y panel para el dueño.",
  robots: { index: false, follow: false },
  openGraph: { title: "Demostración: web y reservas para cabañas", description: "Ejemplo con datos inventados. Probalo como huésped y como dueño.", images: [] },
};
export const viewport: Viewport = { themeColor: "#081420", colorScheme: "dark" };

/** ?para=Nombre sólo dedica la demostración; nunca la presenta como la página de ese negocio. */
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  return <div className={`cab ${sans.variable}`}><CabinDemo dedicated={(p.para ?? "").replace(/\s+/g, " ").trim().slice(0, 60)} /></div>;
}
