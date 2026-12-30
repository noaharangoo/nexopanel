"use client";

import Image from "next/image";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { Booking, Unit } from "@/lib/lodging";
import type { Gear } from "./gear";
import { DEPOSIT, EXTRA_3D, INFO, money, plural, shortDate } from "./data";
import { RoomView } from "./room-view";

type Props = {
  unit: Unit; gear: Gear[]; onGear: (g: Gear[]) => void; book: boolean; dates: ReactNode;
  stay: { from: string; to: string; count: number; people: number; problem: string | null };
  onRequest: (guest: string, phone: string) => Booking; onClose: () => void; openPanel: () => void;
};

/** Ficha de una cabaña: fotos, habitación en 3D, opiniones y reserva sin salir de ahí. */
export function Sheet({ unit, gear, onGear, book, dates, stay, onRequest, onClose, openPanel }: Props) {
  const box = useRef<HTMLDialogElement>(null), form = useRef<HTMLElement>(null);
  const [sent, setSent] = useState<Booking | null>(null);
  const info = INFO[unit.id];
  const toForm = () => form.current?.scrollIntoView({ block: "start" });
  useEffect(() => {
    const d = box.current!;
    if (!d.open) d.showModal();
    if (book) toForm();
    return () => d.close();
  }, [book]);
  const total = unit.price * stay.count;
  const average = (info.reviews.reduce((n, r) => n + r.stars, 0) / info.reviews.length).toLocaleString("es-AR", { maximumFractionDigits: 1 });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (stay.problem) return;
    const f = new FormData(e.currentTarget);
    setSent(onRequest(String(f.get("nombre")).trim(), String(f.get("telefono")).trim())); requestAnimationFrame(toForm);
  }

  return (
    <dialog ref={box} className="sheet" aria-labelledby="ficha" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="inside">
        <header><h2 id="ficha">{unit.name}</h2><button type="button" onClick={onClose}>Cerrar</button></header>
        <div className="body">
          <div className="main">
            <div className="photos" role="region" aria-label={`Fotos de ${unit.name}`} tabIndex={0}>
              {info.photos.map(([file, alt], i) => <Image unoptimized key={file} src={`/demo/${file}.webp`} alt={alt} width={1100} height={825} loading={i < 2 ? "eager" : "lazy"} />)}
            </div>
            <p className="about">{unit.detail} Hasta {unit.sleeps} personas.</p>

            <section>
              <h3>La habitación en 3D</h3>
              <p>Girala con el dedo o el mouse. Tocá abajo para sumar o sacar cosas.</p>
              <RoomView look={info.look} gear={gear} onGear={onGear} name={unit.name} />
              <p className="tip"><strong>Si sos el dueño:</strong> la armamos parecida a la tuya y la equipás vos cuando quieras. Es opcional, {money(EXTRA_3D)} más por habitación.</p>
            </section>

            <section>
              <h3>Qué dicen los huéspedes</h3>
              <p>{average} de 5 en {info.reviews.length} opiniones inventadas para este ejemplo.</p>
              <ul className="reviews">{info.reviews.map((r) => (
                <li key={r.who}><p>{r.text}</p><p><strong>{r.who}</strong><span role="img" aria-label={`${r.stars} de 5 estrellas`}>{"★".repeat(r.stars)}<i>{"★".repeat(5 - r.stars)}</i></span></p></li>))}
              </ul>
              <p className="tip"><strong>Si sos el dueño:</strong> acá van las opiniones reales de tu ficha de Google Maps, con el nombre de quien las escribió.</p>
            </section>
          </div>

          <section className="reserve" ref={form}>
            {sent ? (
              <div role="status">
                <h3>Recibimos tu pedido</h3>
                <p>{unit.name}, del {shortDate(sent.from)} al {shortDate(sent.to)}, {plural(sent.people, "persona")}. Total {money(sent.total)}. Queda firme cuando el dueño confirma la seña de {money(sent.total * DEPOSIT)}.</p>
                <p>En la demostración no se manda ningún mensaje. El pedido ya apareció en el panel del dueño.</p>
                <button type="button" onClick={openPanel}>Verlo como dueño</button>
              </div>
            ) : (
              <>
                <h3>Reservar {unit.name}</h3>
                <p><strong>{money(unit.price)}</strong> por noche</p>
                <div className="dates">{dates}</div>
                <form onSubmit={submit}>
                  <label>Tu nombre<input name="nombre" required maxLength={60} pattern=".*\S.*" autoComplete="off" placeholder="Ej.: Ana Gómez" /></label>
                  <label>Tu WhatsApp<input name="telefono" type="tel" required maxLength={25} pattern="[0-9+ \-]{8,25}" title="Sólo números, espacios o guiones" autoComplete="off" placeholder="Podés inventarlo" /></label>
                  <p role="status" className={stay.problem ? "problem" : undefined}>{stay.problem ?? `${plural(stay.count, "noche")}: ${money(total)}. Seña de ${money(total * DEPOSIT)}, sin comisión.`}</p>
                  <button type="submit" disabled={!!stay.problem}>Pedir la reserva</button>
                </form>
                <p className="hint">Lo que escribas queda sólo en este navegador.</p>
              </>
            )}
          </section>
        </div>
        {!sent && <div className="bar"><p>{stay.problem ?? <><strong>{money(total)}</strong> {plural(stay.count, "noche")}</>}</p><button type="button" onClick={toForm}>{stay.problem ? "Cambiar fechas" : "Reservar"}</button></div>}
      </div>
    </dialog>
  );
}
