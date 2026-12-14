import { describe, expect, it } from "vitest";
import { latestByType, reminderStatus, type ServiceRecord } from "@/lib/maintenance";

const base: ServiceRecord = { id: "1", vehicleId: "v", type: "Óleo", date: "2026-01-01", km: 10000, cost: 0, notes: "" };
const today = new Date(2026, 5, 1);

describe("reminderStatus", () => {
  it("is overdue when current km reached next km", () => {
    expect(reminderStatus({ ...base, nextKm: 15000 }, 15000, today)).toBe("atrasado");
  });
  it("is soon within 500 km", () => {
    expect(reminderStatus({ ...base, nextKm: 15000 }, 14600, today)).toBe("em-breve");
  });
  it("is overdue when date passed", () => {
    expect(reminderStatus({ ...base, nextDate: "2026-05-31" }, 0, today)).toBe("atrasado");
  });
  it("is soon within 30 days", () => {
    expect(reminderStatus({ ...base, nextDate: "2026-06-20" }, 0, today)).toBe("em-breve");
  });
  it("is ok when far away", () => {
    expect(reminderStatus({ ...base, nextKm: 20000, nextDate: "2026-12-01" }, 12000, today)).toBe("ok");
  });
});

describe("latestByType", () => {
  it("keeps only the most recent record per type", () => {
    const r = latestByType([base, { ...base, id: "2", date: "2026-03-01" }]);
    expect(r.map((s) => s.id)).toEqual(["2"]);
  });
});
