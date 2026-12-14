import { describe, expect, it } from "vitest";
import { clientCardSchema, clientNumber, matchesClientCard, type ClientCard } from "./client-cards";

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
    const { consent: _, ...withoutConsent } = base;
    expect(clientCardSchema.safeParse(withoutConsent).success).toBe(false);
  });
  it("ИНН только 10 или 12 цифр", () => {
    expect(clientCardSchema.safeParse({ ...base, inn: "12345" }).success).toBe(false);
    expect(clientCardSchema.safeParse({ ...base, inn: "6164123456" }).success).toBe(true);
  });
});

const card: ClientCard = { ...clientCardSchema.parse(base), id: "1", inn: null, address: null, email: null, note: null, createdAt: "2026-12-14T00:00:00Z" };
describe("номер и поиск клиента", () => {
  it("начинает номера с 1001 и сохраняет их независимо от порядка списка", () => {
    expect(clientNumber("1")).toBe("1001");
    expect(clientNumber("2")).toBe("1002");
    expect(["3", "1"].map(clientNumber)).toEqual(["1003", "1001"]);
  });
  it("находит по части названия без учёта регистра", () => {
    expect(matchesClientCard(card, "пЕТРОВА")).toBe(true);
    expect(matchesClientCard(card, "Другая компания")).toBe(false);
  });
  it("находит по имени контакта", () => {
    expect(matchesClientCard(card, "анна")).toBe(true);
    expect(matchesClientCard(card, "Елена")).toBe(false);
  });
  it("находит телефон с +7, 8 и разделителями или по части номера", () => {
    for (const q of ["+7 (906) 452-52-00", "8 (906) 452-52-00", "906 452"]) expect(matchesClientCard(card, q)).toBe(true);
    expect(matchesClientCard(card, "+7 999 555-11-22")).toBe(false);
  });
  it("ищет точный номер клиента", () => {
    expect(matchesClientCard(card, "1001")).toBe(true);
    expect(matchesClientCard(card, "№ 1001")).toBe(true);
    expect(matchesClientCard(card, "1002")).toBe(false);
  });
});
