import { describe, expect, it } from "vitest";
import { addDays, type Booking, clash, nights, occupancy, searchError, today } from "@/lib/lodging";

const b = (id: number, from: string, to: string, status: Booking["status"] = "confirmada"): Booking =>
  ({ id, unit: "a", from, to, guest: "", phone: "", people: 2, total: 0, status });

describe("reservas de alojamiento", () => {
  it("cuenta noches y cruza meses y años", () => {
    expect(nights("2026-12-30", "2027-01-02")).toBe(3);
    expect(addDays("2028-02-28", 2)).toBe("2028-03-01");
    expect(nights("", "2027-01-02")).toBe(0);
  });
  it("usa la fecha argentina", () => expect(today(new Date("2026-12-31T01:00:00Z"))).toBe("2026-12-30"));
  it("deja entrar el mismo día en que otro sale", () => {
    const list = [b(1, "2027-01-05", "2027-01-08")];
    expect(clash(list, "a", "2027-01-08", "2027-01-10")).toBeUndefined();
    expect(clash(list, "a", "2027-01-03", "2027-01-05")).toBeUndefined();
    expect(clash(list, "a", "2027-01-07", "2027-01-09")?.id).toBe(1);
    expect(clash(list, "a", "2027-01-01", "2027-01-20")?.id).toBe(1);
    expect(clash(list, "b", "2027-01-06", "2027-01-07")).toBeUndefined();
    expect(clash(list, "a", "2027-01-06", "2027-01-07", 1)).toBeUndefined();
  });
  it("los pendientes y cancelados no ocupan; los bloqueos sí", () => {
    expect(clash([b(1, "2027-01-05", "2027-01-08", "pendiente"), b(2, "2027-01-05", "2027-01-08", "cancelada")], "a", "2027-01-05", "2027-01-08")).toBeUndefined();
    expect(clash([b(3, "2027-01-05", "2027-01-08", "bloqueo")], "a", "2027-01-05", "2027-01-08")?.id).toBe(3);
  });
  it("explica las búsquedas inválidas", () => {
    expect(searchError("2027-01-05", "2027-01-05", "2027-01-01")).toMatch(/después/);
    expect(searchError("2026-12-05", "2027-01-05", "2027-01-01")).toMatch(/pasada/);
    expect(searchError("", "", "2027-01-01")).toMatch(/Elegí/);
    expect(searchError("2027-01-05", "2027-01-06", "2027-01-05")).toBeNull();
  });
  it("mide la ocupación sólo dentro del período", () => {
    const units = [{ id: "a", name: "", sleeps: 2, price: 1, detail: "" }];
    expect(occupancy(units, [b(1, "2026-12-30", "2027-01-06")], "2027-01-01", 10)).toBe(50);
    expect(occupancy([], [], "2027-01-01", 10)).toBe(0);
  });
});
