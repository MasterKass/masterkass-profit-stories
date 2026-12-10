import { describe, expect, it } from "vitest";
import { validateInstallRequest } from "./install-request";
import { PERSONAL_DATA_CONSENT_ERROR } from "./consent";

describe("заявка на установку кассы", () => {
  it("принимает имя и российский телефон, нормализуя номер", () => {
    const r = validateInstallRequest({ name: "Иван", phone: "8 (906) 452-52-00", consent: true });
    expect(r.ok && r.value.phone).toBe("+79064525200");
  });
  it("отклоняет пустое имя и неверный телефон", () => {
    const r = validateInstallRequest({ name: " ", phone: "123", consent: true });
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.errors.name).toBeTruthy(); expect(r.errors.phone).toBeTruthy(); }
  });
  it("не принимает заявку без галочки согласия", () => {
    const r = validateInstallRequest({ name: "Иван", phone: "89064525200" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.consent).toBe(PERSONAL_DATA_CONSENT_ERROR);
  });
});
