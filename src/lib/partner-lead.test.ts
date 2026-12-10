import { describe, expect, it } from "vitest";
import { validatePartnerLead } from "./partner-lead";
import { PERSONAL_DATA_CONSENT_ERROR } from "./consent";

describe("заявка на партнёрскую программу", () => {
  it("принимает контакты с явным согласием", () => {
    const r = validatePartnerLead({ name: "Иван", email: "partner@example.ru", consent: true });
    expect(r.ok).toBe(true);
  });

  it("не принимает заявку без галочки согласия", () => {
    const r = validatePartnerLead({ name: "Иван", email: "partner@example.ru" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.consent).toBe(PERSONAL_DATA_CONSENT_ERROR);
  });
});
