import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { readParams, type SearchParams } from "@/lib/utils";
import { CabinDemo } from "./loader";
import "./cabanas.css";

const slab = localFont({
  src: "../../../../node_modules/@fontsource-variable/hepta-slab/files/hepta-slab-latin-wght-normal.woff2",
  weight: "1 900", variable: "--font-slab", display: "swap",
});

export const metadata: Metadata = {
  title: { absolute: "Demostración: web y reservas para cabañas" },
  description: "Ejemplo con datos inventados de una página con reservas y panel para el dueño.",
  robots: { index: false, follow: false },
  openGraph: { title: "Demostración: web y reservas para cabañas", description: "Ejemplo con datos inventados. Probalo como huésped y como dueño.", images: [] },
};
export const viewport: Viewport = { themeColor: "#123244", colorScheme: "light" };

/** ?para=Nombre sólo dedica la demostración; nunca la presenta como la página de ese negocio. */
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  return <div className={`cab ${slab.variable}`}><CabinDemo dedicated={(p.para ?? "").replace(/\s+/g, " ").trim().slice(0, 60)} /></div>;
}
