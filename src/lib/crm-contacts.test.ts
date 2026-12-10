import { describe, expect, it } from "vitest";
import { contactPhoneKey, firstLeadStep, FIRST_LEAD_ACTION } from "./task-board";

describe("первая задача по заявке с сайта", () => {
  it("выяснение потребностей со сроком 30 минут", () => {
    const now = new Date("2026-12-10T15:00:00Z");
    const s = firstLeadStep(now);
    expect(s.action).toBe("Выяснение потребностей и продажа сервиса");
    expect(s.action).toBe(FIRST_LEAD_ACTION);
    expect(s.at.toISOString()).toBe("2026-12-10T15:30:00.000Z");
  });
  it("один контакт на телефон в любом формате", () => {
    expect(contactPhoneKey("+7 (906) 452-52-00")).toBe("79064525200");
    expect(contactPhoneKey("89064525200")).toBe("79064525200");
    expect(contactPhoneKey("9064525200")).toBe("79064525200");
    expect(contactPhoneKey("123")).toBeNull();
  });
});
