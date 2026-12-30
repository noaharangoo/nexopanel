"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { addDays, type Booking, clash, nights, searchError, today, type Unit } from "@/lib/lodging";
import { KEY, load, money, plural, seed, type State } from "./data";
import { Film, type FilmLabel } from "./film";
import { Panel } from "./panel";
import { Sheet } from "./sheet";

export default function CabinDemo({ dedicated }: { dedicated: string }) {
  const [state, setState] = useState(load);
  const [view, setView] = useState<"huesped" | "dueno">("huesped");
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* la demo sigue sin guardar */ } }, [state]);
  const pending = state.bookings.filter((b) => b.status === "pendiente").length;
  const go = (v: typeof view) => { setView(v); window.scrollTo({ top: 0 }); };
  return (
    <>
      <div className="ribbon">
        <p><strong>Demostración{dedicated && ` preparada para ${dedicated}`}.</strong> El negocio, los precios, las opiniones y las reservas son inventados. No es una página oficial.</p>
        <div role="group" aria-label="Cambiar de vista">
          <button type="button" aria-pressed={view === "huesped"} onClick={() => go("huesped")}>Lo que ve el huésped</button>
          <button type="button" aria-pressed={view === "dueno"} onClick={() => go("dueno")}>Panel del dueño{pending > 0 && <span> ({pending})</span>}</button>
        </div>
      </div>
      {view === "huesped"
        ? <Site state={state} setState={setState} openPanel={() => go("dueno")} />
        : <Panel state={state} setState={setState} reset={() => setState(seed())} />}
    </>
  );
}

type Props = { state: State; setState: (f: (s: State) => State) => void; openPanel: () => void };

function Site({ state, setState, openPanel }: Props) {
  const now = today();
  const [from, setFrom] = useState(addDays(now, 7));
  const [to, setTo] = useState(addDays(now, 10));
  const [people, setPeople] = useState(2);
  const [open, setOpen] = useState<{ id: string; book: boolean } | null>(null);
  const error = searchError(from, to, now);
  const count = error ? 0 : nights(from, to);
  const why = (u: Unit) => error ?? (u.sleeps < people ? `Entran hasta ${u.sleeps} personas.` : clash(state.bookings, u.id, from, to) ? "Ocupada en esas fechas." : null);
  const isFree = (u: Unit) => !why(u);
  const free = state.units.filter(isFree);
  const unit = state.units.find((u) => u.id === open?.id);
  const labels: FilmLabel[] = state.units.map((u) => ({ id: u.id, name: u.name, free: isFree(u), note: isFree(u) ? "Libre" : error ? "Sin fechas" : u.sleeps < people ? `Hasta ${u.sleeps}` : "Ocupada" }));
  const dates = (
    <>
      <label>Llegada<input type="date" required min={now} value={from} onChange={(e) => {
        const v = e.target.value; setFrom(v); if (v && nights(v, to) < 1) setTo(addDays(v, 1));
      }} /></label>
      <label>Salida<input type="date" required min={from ? addDays(from, 1) : now} value={to} onChange={(e) => setTo(e.target.value)} /></label>
      <label>Personas<select value={people} onChange={(e) => setPeople(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
    </>
  );

  function request(u: Unit, guest: string, phone: string) {
    const booking: Booking = { id: state.next, unit: u.id, from, to, people, total: u.price * count, status: "pendiente", guest, phone };
    setState((s) => ({ ...s, next: s.next + 1, bookings: [...s.bookings, booking] }));
    return booking;
  }

  return (
    <main>
      <Film lit={state.units.map(isFree)} labels={labels} paused={!!open} onPick={(id) => setOpen({ id, book: false })}>
        <h2>Las que tienen luz están libres.</h2>
        <div>
          <form className="search" onSubmit={(e) => { e.preventDefault(); document.getElementById("cabanas")?.scrollIntoView(); }}>{dates}<button type="submit">Ver cabañas</button></form>
          <p className="result" role="status">{error ?? (free.length ? `${plural(free.length, "cabaña libre", "cabañas libres")} por ${plural(count, "noche")}.` : "No queda ninguna libre para esas fechas. Probá con otras.")}</p>
        </div>
      </Film>

      <section className="wrap units" id="cabanas">
        <h2>Elegí la tuya.</h2>
        <ul>
          {state.units.map((u) => {
            const no = why(u);
            return (
              <li key={u.id} data-off={!!no || undefined}>
                <button type="button" className="photo" aria-label={`Ver fotos de ${u.name}`} onClick={() => setOpen({ id: u.id, book: false })}><Image unoptimized src={`/demo/${u.id}.webp`} alt="" width={1200} height={900} /></button>
                <h3>{u.name}</h3>
                <p>{u.detail} Hasta {u.sleeps} personas.</p>
                <p className="price"><strong>{money(u.price)}</strong> por noche{!no && <span>{money(u.price * count)} en total</span>}</p>
                {no && <p className="off">{no}</p>}
                <p className="actions"><button type="button" onClick={() => setOpen({ id: u.id, book: false })}>Ver {u.name}</button>{!no && <button type="button" className="ghost" onClick={() => setOpen({ id: u.id, book: true })}>Reservar {u.name}</button>}</p>
              </li>
            );
          })}
        </ul>
        <p className="credit">Fotos de ejemplo, de Unsplash. En tu página van las de tus cabañas.</p>
      </section>

      <footer>
        <div className="wrap">
          <h2>Así puede verse la tuya.</h2>
          <p>Con tus fotos, tus precios, tus opiniones y tu WhatsApp. Cada pedido te llega a un panel como este.</p>
          <button type="button" onClick={openPanel}>Abrir el panel del dueño</button>
        </div>
      </footer>

      {unit && open && (
        <Sheet key={unit.id} unit={unit} book={open.book} dates={dates} stay={{ from, to, count, people, problem: why(unit) }}
          gear={state.gear[unit.id] ?? []} onGear={(g) => setState((s) => ({ ...s, gear: { ...s.gear, [unit.id]: g } }))}
          onRequest={(guest, phone) => request(unit, guest, phone)} onClose={() => setOpen(null)} openPanel={openPanel} />
      )}
    </main>
  );
}
