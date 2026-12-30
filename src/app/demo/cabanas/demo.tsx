"use client";

import { type FormEvent, useEffect, useState } from "react";
import { addDays, type Booking, clash, nights, searchError, today, type Unit } from "@/lib/lodging";
import { Panel } from "./panel";

export type State = { units: Unit[]; bookings: Booking[]; next: number };
export const KEY = "demo-cabanas-v1";
export const DEPOSIT = 0.3;
export const money = (n: number) => `$\u00a0${Math.round(n).toLocaleString("es-AR")}`;
export const shortDate = (d: string) => new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function seed(): State {
  const t = today();
  const b = (id: number, unit: string, a: number, z: number, guest: string, people: number, total: number, status: Booking["status"]): Booking =>
    ({ id, unit, from: addDays(t, a), to: addDays(t, z), guest, phone: "", people, total, status });
  return {
    next: 6,
    units: [
      { id: "algarrobo", name: "Algarrobo", sleeps: 2, price: 78000, detail: "Un ambiente con hogar a leña y deck propio." },
      { id: "molle", name: "Molle", sleeps: 4, price: 105000, detail: "Dos dormitorios, cocina completa y asador." },
      { id: "tala", name: "Tala", sleeps: 4, price: 112000, detail: "Dos dormitorios y galería mirando al arroyo." },
      { id: "quebracho", name: "Quebracho", sleeps: 6, price: 148000, detail: "Tres dormitorios, dos baños y quincho cerrado." },
    ],
    bookings: [
      b(1, "quebracho", 6, 11, "Familia Ledesma", 5, 740000, "confirmada"),
      b(2, "molle", 1, 5, "Carla Ibáñez", 3, 420000, "confirmada"),
      b(3, "tala", 7, 10, "Martín Roldán", 4, 336000, "pendiente"),
      b(4, "algarrobo", 0, 3, "Sofía Peralta", 2, 234000, "confirmada"),
      b(5, "algarrobo", 12, 14, "Arreglo del techo", 0, 0, "bloqueo"),
    ],
  };
}

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "") as State;
    if (Array.isArray(s.units) && Array.isArray(s.bookings) && s.next) return s;
  } catch { /* sin datos previos o almacenamiento bloqueado */ }
  return seed();
}

const Cabin = ({ lit }: { lit: boolean }) => (
  <svg viewBox="0 0 140 104" aria-hidden="true" className={lit ? "lit" : "dark"}>
    <path className="smoke" d="M104 16c-6-5 5-7 0-14" />
    <path className="wood-2" d="M98 18h11v24H98z" />
    <path className="wood" d="M18 50h104v52H18z" />
    <path className="log" d="M18 63h104M18 76h104M18 89h104" />
    <path className="roof" d="M70 8 4 54h16l50-34 50 34h16z" />
    <path className="wood" d="M70 21 22 53h96z" />
    <path className="glass" d="M29 62h24v22H29zM87 62h24v22H87zM64 34h12v11H64z" />
    <path className="frame" d="M41 62v22M29 73h24M99 62v22M87 73h24" />
    <path className="door" d="M61 64h18v38H61z" />
  </svg>
);

export default function CabinDemo({ dedicated }: { dedicated: string }) {
  const [state, setState] = useState(load);
  const [view, setView] = useState<"huesped" | "dueno">("huesped");
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* la demo sigue sin guardar */ } }, [state]);
  const pending = state.bookings.filter((b) => b.status === "pendiente").length;
  const go = (v: typeof view) => { setView(v); window.scrollTo({ top: 0 }); };
  return (
    <>
      <div className="ribbon">
        <p><strong>Demostración{dedicated && ` preparada para ${dedicated}`}.</strong> El negocio, los precios y las reservas son inventados. No es una página oficial.</p>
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

type Props = { state: State; setState: (f: (s: State) => State) => void };

function Site({ state, setState, openPanel }: Props & { openPanel: () => void }) {
  const now = today();
  const [from, setFrom] = useState(addDays(now, 7));
  const [to, setTo] = useState(addDays(now, 10));
  const [people, setPeople] = useState(2);
  const [chosen, setChosen] = useState<string | null>(null);
  const [sent, setSent] = useState<Booking | null>(null);
  const error = searchError(from, to, now);
  const count = error ? 0 : nights(from, to);
  const isFree = (u: Unit) => !error && u.sleeps >= people && !clash(state.bookings, u.id, from, to);
  const free = state.units.filter(isFree);
  const unit = free.find((u) => u.id === chosen);
  const change = (f: () => void) => { f(); setSent(null); };

  function pick(id: string) {
    setChosen(id); setSent(null);
    requestAnimationFrame(() => document.getElementById("pedido")?.scrollIntoView({ block: "center" }));
  }
  function request(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!unit) return;
    const data = new FormData(e.currentTarget);
    const booking: Booking = {
      id: state.next, unit: unit.id, from, to, people, total: unit.price * count, status: "pendiente",
      guest: String(data.get("nombre")).trim(), phone: String(data.get("telefono")).trim(),
    };
    setState((s) => ({ ...s, next: s.next + 1, bookings: [...s.bookings, booking] }));
    setSent(booking); setChosen(null);
  }

  return (
    <main>
      <section className="hero">
        <svg className="hills" viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden="true">
          <path className="h1" d="M0 190 150 96l120 66 190-132 170 128 150-84 210 118 170-104 280 132v210H0z" />
          <path className="h2" d="M0 262 220 172l210 84 240-118 230 122 220-88 320 110v138H0z" />
          <path className="h3" d="M0 330q240-62 480-26t480-10 480 22v104H0z" />
        </svg>
        <div className="wrap">
          <h1>Cabañas del Arroyo</h1>
          <p className="lead">Cuatro cabañas al pie de las sierras. Las que tienen la luz prendida están libres en tus fechas.</p>
          <form className="search" onSubmit={(e) => { e.preventDefault(); document.getElementById("cabanas")?.scrollIntoView(); }}>
            <label>Llegada<input type="date" required min={now} value={from} onChange={(e) => change(() => {
              const v = e.target.value; setFrom(v); if (v && nights(v, to) < 1) setTo(addDays(v, 1));
            })} /></label>
            <label>Salida<input type="date" required min={from ? addDays(from, 1) : now} value={to} onChange={(e) => change(() => setTo(e.target.value))} /></label>
            <label>Personas<select value={people} onChange={(e) => change(() => setPeople(Number(e.target.value)))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
            <button type="submit">Ver cabañas libres</button>
          </form>
          <p className="result" role="status">{error ?? (free.length ? `${plural(free.length, "cabaña libre", "cabañas libres")} por ${plural(count, "noche")}.` : "No queda ninguna libre para esas fechas. Probá con otras.")}</p>
        </div>
        <ul className="village">
          {state.units.map((u) => (
            <li key={u.id} style={{ flexGrow: 3 + u.sleeps / 2 }}><Cabin lit={isFree(u)} /><span>{u.name}<small>{isFree(u) ? "Libre" : error ? "Sin fechas" : u.sleeps < people ? `Hasta ${u.sleeps}` : "Ocupada"}</small></span></li>
          ))}
        </ul>
      </section>

      <section className="wrap units" id="cabanas">
        <h2>Elegí tu cabaña</h2>
        <ul>
          {state.units.map((u) => {
            const ok = isFree(u);
            return (
              <li key={u.id} data-off={!ok || undefined}>
                <h3>{u.name}</h3>
                <p>{u.detail} Hasta {u.sleeps} personas.</p>
                <p className="price"><strong>{money(u.price)}</strong> por noche{ok && <span>{money(u.price * count)} en total</span>}</p>
                {ok ? <button type="button" onClick={() => pick(u.id)}>Pedir {u.name}</button> : <p className="off">{error ? "Elegí fechas válidas" : u.sleeps < people ? "Es chica para tu grupo" : "Ocupada en esas fechas"}</p>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="ask" id="pedido">
        <div className="wrap">
          {sent ? (
            <div role="status">
              <h2>Recibimos tu pedido</h2>
              <p>{state.units.find((u) => u.id === sent.unit)?.name}, del {shortDate(sent.from)} al {shortDate(sent.to)}, {plural(sent.people, "persona")}. Total {money(sent.total)}. La reserva queda firme cuando el dueño confirma la seña de {money(sent.total * DEPOSIT)}.</p>
              <p>En la demostración no se manda ningún mensaje. El pedido ya apareció en el panel del dueño.</p>
              <button type="button" onClick={openPanel}>Verlo como dueño</button>
            </div>
          ) : unit ? (
            <form onSubmit={request}>
              <h2>Pedir {unit.name}</h2>
              <p>Del {shortDate(from)} al {shortDate(to)}, {plural(count, "noche")}, {plural(people, "persona")}. Total {money(unit.price * count)}, con una seña de {money(unit.price * count * DEPOSIT)}.</p>
              <div className="fields">
                <label>Tu nombre<input name="nombre" required maxLength={60} pattern=".*\S.*" autoComplete="off" placeholder="Ej.: Ana Gómez" /></label>
                <label>Tu WhatsApp<input name="telefono" type="tel" required maxLength={25} pattern="[0-9+ \-]{8,25}" title="Sólo números, espacios o guiones" autoComplete="off" placeholder="Podés inventarlo" /></label>
                <button type="submit">Pedir la reserva</button>
              </div>
              <p className="hint">Lo que escribas queda sólo en este navegador.</p>
            </form>
          ) : (
            <div><h2>Reservás sin comisión de por medio</h2><p>Elegís la cabaña, dejás tu nombre y tu WhatsApp, y el dueño te confirma. Probalo con una de las que están libres.</p></div>
          )}
        </div>
      </section>
      <footer><div className="wrap">En tu página van tus fotos, tus precios, tu ubicación y tu WhatsApp.</div></footer>
    </main>
  );
}

