import { describe, expect, it } from "vitest";
import { trialCounts, trialWindow } from "./clients";

describe("бесплатный период", () => {
  it("длится 30 дней от связки кассы", () => {
    const w = trialWindow(new Date("2026-12-02T12:00:00Z"));
    expect(w.trial_ends_at).toBe("2027-01-01T12:00:00.000Z");
  });
  it("в «Хозяине» считаются только кассы на действующем периоде", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    const c = trialCounts([
      { tariff: "cyan", status: "trial", trial_ends_at: "2027-01-01T00:00:00Z" },
      { tariff: "cyan", status: "pending", trial_ends_at: null },
      { tariff: "lime", status: "trial", trial_ends_at: "2026-12-01T00:00:00Z" },
      { tariff: "amber", status: "active", trial_ends_at: "2026-12-20T00:00:00Z" },
    ], now);
    expect(c).toEqual({ cyan: 1, lime: 0, amber: 0 });
  });
});
