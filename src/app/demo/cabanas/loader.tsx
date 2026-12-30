"use client";

import dynamic from "next/dynamic";

// Los datos viven en este navegador, así que no hay nada que dibujar en el servidor.
export const CabinDemo = dynamic(() => import("./demo"), { ssr: false, loading: () => <p className="loading">Abriendo la demostración…</p> });
