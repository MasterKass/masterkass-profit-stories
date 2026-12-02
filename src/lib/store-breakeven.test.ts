import { describe, it, expect } from "vitest";
import { storeBreakeven, breakevenDay } from "./store-breakeven";

describe("точка безубыточности точки", () => {
  it("230 000 ₽ расходов при марже 65% — 353 847 ₽ в месяц", () => {
    const r = storeBreakeven({ rent: 80000, payroll: 120000, other: 30000, marginPct: 65 }, 30);
    expect(r.month).toBe(353847);
    expect(r.day).toBe(11795);
  });
  it("нулевая маржа не даёт порога", () => {
    expect(storeBreakeven({ rent: 1, payroll: 0, other: 0, marginPct: 0 }, 30).month).toBeNull();
  });
  it("прогноз даты выхода в плюс по темпу", () => {
    expect(breakevenDay(200000, 10, 360000, 30)).toEqual({ reached: false, day: 18 });
    expect(breakevenDay(400000, 10, 360000, 30).reached).toBe(true);
  });
});
