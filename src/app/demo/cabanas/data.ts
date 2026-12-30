import { addDays, type Booking, today, type Unit } from "@/lib/lodging";
import type { Gear } from "./gear";
import type { RoomStyle } from "./room";

export type State = { units: Unit[]; bookings: Booking[]; next: number; gear: Record<string, Gear[]> };
export const KEY = "demo-cabanas-v2";
export const DEPOSIT = 0.3;
export const EXTRA_3D = 5000;
export const money = (n: number) => `$\u00a0${Math.round(n).toLocaleString("es-AR")}`;
export const shortDate = (d: string) => new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

type Info = { look: RoomStyle; photos: [file: string, alt: string][]; reviews: { who: string; stars: number; text: string }[] };
/** Fotos de muestra y opiniones inventadas: el complejo no existe. */
export const INFO: Record<string, Info> = {
  algarrobo: {
    look: { beds: "doble", wall: 0xe2b98a, cloth: 0xe6dccb, accent: 0xb9552f },
    photos: [["algarrobo-1", "Dormitorio de madera con cama doble"], ["algarrobo", "Cabaña alpina entre los árboles"], ["algarrobo-2", "Estar con hogar"], ["algarrobo-3", "Baño con plantas"]],
    reviews: [{ who: "Marcela, de Rosario", stars: 5, text: "Prendimos el hogar la primera noche y no salimos más. Muy tranquilo todo." }, { who: "Joaquín, de Pilar", stars: 4, text: "Hermosa para ir en pareja. El camino de entrada, despacito si llovió." }, { who: "Lucía, de Córdoba", stars: 5, text: "Cama comodísima y el deck a la mañana es un lujo." }],
  },
  molle: {
    look: { beds: "simples", wall: 0xe9dcc8, cloth: 0x9db4a4, accent: 0x2f6d62 },
    photos: [["molle-1", "Dormitorio con salida al jardín"], ["molle", "Frente de la cabaña con galería"], ["molle-2", "Estar amplio con sillones"], ["molle-3", "Baño con ducha vidriada"]],
    reviews: [{ who: "Familia Sosa, de Santa Fe", stars: 5, text: "Fuimos con los chicos y sobró lugar. La cocina tiene de todo." }, { who: "Damián, de La Plata", stars: 5, text: "Asador grande y buena sombra. Volvemos seguro." }, { who: "Paula, de Mendoza", stars: 4, text: "Muy limpia. El wifi anda mejor en el estar que en las piezas." }],
  },
  tala: {
    look: { beds: "doble", wall: 0xcfa67c, cloth: 0xccd6d8, accent: 0x31566f },
    photos: [["tala-1", "Dormitorio con plantas y luz cálida"], ["tala", "Cabaña alpina con guirnalda de luces"], ["tala-2", "Estar luminoso con plantas"], ["tala-3", "Cama junto al ventanal"]],
    reviews: [{ who: "Romina, de Quilmes", stars: 5, text: "Te dormís escuchando el arroyo. No hace falta más nada." }, { who: "Esteban, de Tandil", stars: 5, text: "La galería es lo mejor. Nos quedamos ahí todas las tardes." }, { who: "Vale, de Paraná", stars: 5, text: "Nos resolvieron todo por WhatsApp en el momento." }],
  },
  quebracho: {
    look: { beds: "simples", wall: 0xb98d66, cloth: 0xe9dfca, accent: 0xb8862f },
    photos: [["quebracho-1", "Dormitorio principal con ventanales"], ["quebracho", "Cabaña grande entre pinos"], ["quebracho-2", "Dormitorio con dos camas"], ["quebracho-3", "Comedor con mesa grande"]],
    reviews: [{ who: "Los Benítez, de Morón", stars: 5, text: "Éramos seis y entramos cómodos. El quincho cerrado salvó el día de lluvia." }, { who: "Carolina, de San Luis", stars: 4, text: "Muy completa. Llevá abrigo, que de noche refresca." }, { who: "Hernán, de Rafaela", stars: 5, text: "Dos baños, un detalle que se agradece yendo en grupo." }],
  },
};

export function seed(): State {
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
    gear: {
      algarrobo: ["alfombra", "hogar", "sillon"], molle: ["alfombra", "escritorio", "planta"],
      tala: ["alfombra", "hogar", "hidro", "planta"], quebracho: ["alfombra", "cocina", "tele"],
    },
  };
}

export function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "") as State;
    if (Array.isArray(s.units) && Array.isArray(s.bookings) && s.next && s.gear) return s;
  } catch { /* sin datos previos o almacenamiento bloqueado */ }
  return seed();
}
