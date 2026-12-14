import { describe, expect, it } from "vitest";
import { clientCardSchema } from "./client-cards";

const base = { companyName: "ИП Петрова", contactName: "Анна", phone: "8 (906) 452-52-00", registers: [{ model: "Эвотор 6" }], services: ["fn", "fn", "ofd"], consent: true };

describe("карточка клиента", () => {
  it("нормализует телефон и убирает повторы сервисов", () => {
    const r = clientCardSchema.parse(base);
    expect(r.phone).toBe("79064525200");
    expect(r.services).toEqual(["fn", "ofd"]);
  });
  it("требует хотя бы одну кассу", () => {
    expect(clientCardSchema.safeParse({ ...base, registers: [] }).success).toBe(false);
  });
  it("без согласия не сохраняет", () => {
    expect(clientCardSchema.safeParse({ ...base, consent: false }).success).toBe(false);
  });
  it("ИНН только 10 или 12 цифр", () => {
    expect(clientCardSchema.safeParse({ ...base, inn: "12345" }).success).toBe(false);
    expect(clientCardSchema.safeParse({ ...base, inn: "6164123456" }).success).toBe(true);
  });
});
