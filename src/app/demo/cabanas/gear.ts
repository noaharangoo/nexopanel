/** Lo que se puede sumar a la habitación en 3D. */
export const GEAR = [
  ["alfombra", "Alfombra"], ["hogar", "Hogar a leña"], ["hidro", "Hidromasaje"], ["cocina", "Cocinita"], ["tele", "Tele"],
  ["escritorio", "Escritorio"], ["sillon", "Sillón"], ["cuna", "Cuna"], ["planta", "Planta"],
] as const;
export type Gear = (typeof GEAR)[number][0];
