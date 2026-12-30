"use client";

import { type ReactNode, useEffect, useRef } from "react";
import type { Scene3D } from "./scene";

export type FilmLabel = { id: string; name: string; free: boolean; note: string };

const LINES = ["El arroyo pasa por la puerta.", "De noche, se prende el fuego.", "Adentro, todo listo.", "Arriba, todas las estrellas."];

/** Recorrido en 3D atado al scroll. Si no hay WebGL queda la imagen fija y las reservas funcionan igual. */
export function Film({ lit, labels, paused, onPick, children }: { lit: boolean[]; labels: FilmLabel[]; paused: boolean; onPick: (id: string) => void; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), book = useRef<HTMLElement>(null), tags = useRef<HTMLUListElement>(null);
  const scene = useRef<Scene3D | null>(null), key = lit.join();
  const latest = useRef(lit), skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gone = false;
    const progress = () => {
      const top = stage.current!.parentElement!.getBoundingClientRect().top;
      const span = book.current!.offsetTop;
      return Math.min(1, Math.max(0, -top / span));
    };
    const scroll = () => {
      const p = progress();
      scene.current?.setProgress(calm ? Math.round(p * 5) / 5 : p);
      skip.current!.style.visibility = p > 0.9 ? "hidden" : "visible";
      stage.current!.querySelectorAll<HTMLElement>("[data-at]").forEach((el) => {
        const off = p * 5 - Number(el.dataset.at), show = Math.max(0, Math.min(1, 1.7 - Math.abs(off) * 3.4));
        el.style.opacity = String(show);
        if (!calm) el.style.transform = `translateY(${-off * 3.5}rem)`;
      });
    };
    scroll();
    window.addEventListener("scroll", scroll, { passive: true }); window.addEventListener("resize", scroll);
    import("./scene").then(({ createScene }) => {
      if (gone) return;
      const s = createScene(canvas.current!, calm);
      scene.current = s; s.setLit(latest.current); scroll();
      s.onLabels((at) => at.forEach((a, i) => {
        const el = tags.current?.children[i] as HTMLElement | undefined; if (!el) return;
        el.style.visibility = a.show ? "visible" : "hidden"; el.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, 0)`;
      }));
      stage.current!.dataset.ready = "";
    }).catch(() => { /* sin WebGL: se ve la imagen fija */ });
    return () => { gone = true; window.removeEventListener("scroll", scroll); window.removeEventListener("resize", scroll); scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { latest.current = key.split(",").map((v) => v === "true"); scene.current?.setLit(latest.current); }, [key]);

  useEffect(() => { scene.current?.setPaused(paused); }, [paused]);
  const jump = () => { book.current!.scrollIntoView({ behavior: "instant" }); book.current!.focus({ preventScroll: true }); };

  return (
    <section className="film">
      <div className="stage" ref={stage}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="title" data-at="0"><h1>Cabañas del Arroyo</h1><p>Cuatro cabañas en las sierras.</p></div>
        {LINES.map((l, i) => <p className="line" key={l} data-at={i + 1}>{l}</p>)}
        <button type="button" className="skip" ref={skip} onClick={jump}>Saltar</button>
        <ul className="village" ref={tags}>
          {labels.map((l) => <li key={l.id} className={l.free ? "lit" : "dark"}><button type="button" disabled={!l.free} onClick={() => onPick(l.id)}>{l.name}<small>{l.note}</small></button></li>)}
        </ul>
      </div>
      <section className="book" ref={book} tabIndex={-1}>{children}</section>
    </section>
  );
}
