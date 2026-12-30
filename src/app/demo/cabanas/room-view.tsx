"use client";

import { useEffect, useRef, useState } from "react";
import { GEAR, type Gear } from "./gear";
import type { Room3D, RoomStyle } from "./room";

/** Habitación en 3D: se gira arrastrando y se equipa con los botones. */
export function RoomView({ look, gear, onGear, name }: { look: RoomStyle; gear: Gear[]; onGear: (g: Gear[]) => void; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), room = useRef<Room3D | null>(null), now = useRef({ gear, night: false });
  const [status, setStatus] = useState<"cargando" | "listo" | "sin3d">("cargando");
  const [night, setNight] = useState(false);
  useEffect(() => {
    let gone = false;
    import("./room").then(({ createRoom }) => {
      if (gone) return;
      const r = createRoom(canvas.current!, look, matchMedia("(prefers-reduced-motion: reduce)").matches);
      room.current = r; r.setGear(now.current.gear); r.setNight(now.current.night); setStatus("listo");
    }).catch(() => { if (!gone) setStatus("sin3d"); });
    return () => { gone = true; room.current?.dispose(); room.current = null; };
  }, [look]);
  useEffect(() => { now.current = { gear, night }; room.current?.setGear(gear); room.current?.setNight(night); }, [gear, night]);

  if (status === "sin3d") return <p>Este navegador no puede mostrar la habitación en 3D. Las fotos se ven igual.</p>;
  return (
    <div className="room" data-night={night || undefined}>
      <div className="view">
        <canvas ref={canvas} role="img" aria-label={`Habitación de ${name} en 3D`} />
        {status === "cargando" && <p>Armando la habitación…</p>}
        <button type="button" className="light" aria-pressed={night} onClick={() => setNight(!night)}>{night ? "Ver de día" : "Ver de noche"}</button>
      </div>
      <div className="gear" role="group" aria-label={`Equipar la habitación de ${name}`}>
        {GEAR.map(([id, label]) => {
          const on = gear.includes(id);
          return <button type="button" key={id} aria-pressed={on} onClick={() => onGear(on ? gear.filter((g) => g !== id) : [...gear, id])}>{label}</button>;
        })}
      </div>
    </div>
  );
}
