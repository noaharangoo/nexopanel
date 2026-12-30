"use client";

import { type FormEvent, useState } from "react";
import { addDays, type Booking, clash, nights, occupancy, today } from "@/lib/lodging";
import { DEPOSIT, EXTRA_3D, INFO, money, plural, shortDate, type State } from "./data";
import { RoomView } from "./room-view";

const DAYS = 14;
const LABEL = { pendiente: "Pendiente", confirmada: "Confirmada", cancelada: "Cancelada", bloqueo: "Bloqueada" } as const;
const weekday = (d: string) => new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`)).slice(0, 2);

export function Panel({ state, setState, reset }: { state: State; setState: (f: (s: State) => State) => void; reset: () => void }) {
  const now = today();
  const [note, setNote] = useState("");
  const [room, setRoom] = useState(state.units[0].id);
  const name = (id: string) => state.units.find((u) => u.id === id)?.name ?? id;
  const pending = state.bookings.filter((b) => b.status === "pendiente");
  const list = state.bookings.filter((b) => (b.status === "confirmada" || b.status === "bloqueo") && b.to > now).sort((a, b) => a.from.localeCompare(b.from));
  const income = list.filter((b) => b.status === "confirmada").reduce((n, b) => n + b.total, 0);
  const days = Array.from({ length: DAYS }, (_, i) => addDays(now, i));
  const set = (id: number, status: Booking["status"]) => setState((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));

  function confirm(b: Booking) {
    const other = clash(state.bookings, b.unit, b.from, b.to, b.id);
    if (other) return setNote(`${name(b.unit)} ya está ocupada del ${shortDate(other.from)} al ${shortDate(other.to)}. No se confirmó para evitar una doble reserva.`);
    set(b.id, "confirmada");
    setNote(`Reserva de ${b.guest} confirmada. Esas fechas ya no aparecen libres en la página.`);
  }
  function block(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const [unit, from, to] = ["unidad", "desde", "hasta"].map((k) => String(f.get(k)));
    if (nights(from, to) < 1) return setNote("La fecha final tiene que ser posterior a la inicial.");
    if (clash(state.bookings, unit, from, to)) return setNote(`${name(unit)} ya tiene una reserva en esas fechas.`);
    setState((s) => ({ ...s, next: s.next + 1, bookings: [...s.bookings, { id: s.next, unit, from, to, guest: "Fechas bloqueadas", phone: "", people: 0, total: 0, status: "bloqueo" }] }));
    setNote(`${name(unit)} queda bloqueada del ${shortDate(from)} al ${shortDate(to)}.`);
  }

  return (
    <main className="panel wrap">
      <h1>Hoy en Cabañas del Arroyo</h1>
      <dl className="figures">
        <div><dt>Pedidos para responder</dt><dd>{pending.length}</dd></div>
        <div><dt>Ocupación, próximos 14 días</dt><dd>{occupancy(state.units, state.bookings, now, DAYS)}%</dd></div>
        <div><dt>Reservas confirmadas</dt><dd>{money(income)}</dd></div>
      </dl>
      <p className="note" role="status">{note}</p>

      <section>
        <h2>Pedidos para responder</h2>
        {pending.length === 0 ? <p>No hay pedidos sin responder. Hacé uno desde la vista del huésped.</p> : (
          <ul className="requests">{pending.map((b) => (
            <li key={b.id}>
              <div><h3>{b.guest}</h3><p>{name(b.unit)}, del {shortDate(b.from)} al {shortDate(b.to)}, {plural(b.people, "persona")}{b.phone && `. WhatsApp ${b.phone}`}</p><p>Total {money(b.total)}. Seña {money(b.total * DEPOSIT)}.</p></div>
              <div className="actions"><button type="button" onClick={() => confirm(b)}>Me llegó la seña, confirmar</button><button type="button" className="quiet" onClick={() => { set(b.id, "cancelada"); setNote(`Pedido de ${b.guest} rechazado.`); }}>Rechazar</button></div>
            </li>))}
          </ul>
        )}
      </section>

      <section>
        <h2>Próximos 14 días</h2>
        <div className="scroll" tabIndex={0} role="region" aria-label="Calendario de los próximos 14 días">
          <table>
            <thead><tr><th scope="col">Cabaña</th>{days.map((d) => <th scope="col" key={d}>{weekday(d)}<b>{Number(d.slice(8))}</b></th>)}</tr></thead>
            <tbody>{state.units.map((u) => (
              <tr key={u.id}><th scope="row">{u.name}</th>{days.map((d) => {
                const b = clash(state.bookings, u.id, d, addDays(d, 1));
                return <td key={d} data-s={b?.status} title={b ? `${b.guest} (${LABEL[b.status]})` : "Libre"}><span>{b ? (b.status === "bloqueo" ? "Bloqueada" : "Ocupada") : "Libre"}</span></td>;
              })}</tr>))}
            </tbody>
          </table>
        </div>
        <p className="key"><i data-s="confirmada" /> Reservada <i data-s="bloqueo" /> Bloqueada <i /> Libre</p>
      </section>

      <div className="two">
        <section>
          <h2>Lo que viene</h2>
          {list.length === 0 ? <p>Todavía no hay reservas confirmadas.</p> : (
            <ul className="coming">{list.map((b) => (
              <li key={b.id}><div><h3>{b.guest}</h3><p>{name(b.unit)}, del {shortDate(b.from)} al {shortDate(b.to)}{b.total > 0 && `. ${money(b.total)}`}</p></div>
                <button type="button" className="quiet" aria-label={`${b.status === "bloqueo" ? "Liberar" : "Cancelar"}: ${b.guest}, ${name(b.unit)}`} onClick={() => { set(b.id, "cancelada"); setNote("Listo: esas fechas volvieron a quedar libres."); }}>{b.status === "bloqueo" ? "Liberar" : "Cancelar"}</button></li>))}
            </ul>
          )}
        </section>
        <section>
          <h2>Precios por noche</h2>
          <div className="prices">{state.units.map((u) => (
            <label key={u.id}>{u.name}<input type="number" inputMode="numeric" min={0} step={1000} value={u.price} onChange={(e) => {
              const price = Math.max(0, Math.min(99_999_999, Number(e.target.value) || 0));
              setState((s) => ({ ...s, units: s.units.map((x) => (x.id === u.id ? { ...x, price } : x)) }));
            }} /></label>))}
          </div>
          <h2>Bloquear fechas</h2>
          <form className="block" onSubmit={block}>
            <label>Cabaña<select name="unidad">{state.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
            <label>Desde<input type="date" name="desde" required min={now} /></label>
            <label>Hasta<input type="date" name="hasta" required min={addDays(now, 1)} /></label>
            <button type="submit">Bloquear</button>
          </form>
        </section>
      </div>
      <section>
        <h2>Habitaciones en 3D</h2>
        <p>Equipalas como están de verdad. El huésped las ve así en tu página. Es un extra opcional: {money(EXTRA_3D)} más por habitación.</p>
        <div className="tabs" role="group" aria-label="Elegir cabaña">{state.units.map((u) => <button type="button" key={u.id} aria-pressed={room === u.id} onClick={() => setRoom(u.id)}>{u.name}</button>)}</div>
        <RoomView key={room} look={INFO[room].look} name={name(room)} gear={state.gear[room] ?? []} onGear={(g) => setState((s) => ({ ...s, gear: { ...s.gear, [room]: g } }))} />
      </section>
      <p className="reset"><button type="button" className="quiet" onClick={() => { reset(); setNote("La demostración volvió a empezar."); }}>Empezar la demostración de nuevo</button></p>
    </main>
  );
}
