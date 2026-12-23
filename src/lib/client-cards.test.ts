import { describe, expect, it } from "vitest";
import { editClientCardSchema, registerSchema, REGISTER_BRANDS, clientCardSchema, clientNumber, matchesClientCard, type ClientCard, EMPTY_CLIENT_CARD, clientCardTitle, mergeClientCard } from "./client-cards";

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
  it("начинает номера с 1 и сохраняет их независимо от порядка списка", () => {
    expect(clientNumber("1")).toBe("1");
    expect(clientNumber("2")).toBe("2");
    expect(["3", "1"].map(clientNumber)).toEqual(["3", "1"]);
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
    expect(matchesClientCard(card, "1")).toBe(true);
    expect(matchesClientCard(card, "№ 1")).toBe(true);
    expect(matchesClientCard(card, "2")).toBe(false);
    expect(matchesClientCard(card, "1001")).toBe(false);
  });
});

describe("один телефон — один клиент", () => {
  const anketa = { companyName: "ИП Иванова", contactName: "Анна", inn: "616100123456", address: "Ростов", email: "a@b.ru", note: null,
    registers: [{ model: "Эвотор 6" as const, serial: "123" }], services: ["fn"] };
  it("заявка только с телефоном создаёт клиента без компании, заголовком служит имя или телефон", () => {
    const card = mergeClientCard(EMPTY_CLIENT_CARD, { contactName: undefined, email: "a@b.ru" });
    expect(card).toEqual({ ...EMPTY_CLIENT_CARD, email: "a@b.ru" });
    expect(clientCardTitle({ ...card, phone: "79005551234" })).toBe("+7 900 555-12-34");
    expect(clientCardTitle({ ...card, contactName: "Анна", phone: "79005551234" })).toBe("Анна");
  });
  it("повтор телефона дополняет пустые поля и не перезаписывает внесённые", () => {
    const fromLead = mergeClientCard(EMPTY_CLIENT_CARD, { contactName: "Аня" });
    expect(mergeClientCard(fromLead, anketa)).toEqual({ ...anketa, contactName: "Аня" });
    expect(mergeClientCard(anketa, { companyName: "Чужая фирма", contactName: "Пётр", email: "x@y.ru", inn: "000" })).toEqual(anketa);
  });
  it("новые кассы и сервисы добавляются без повторов", () => {
    const next = mergeClientCard(anketa, { registers: [{ model: "Эвотор 6", serial: "123" }, { model: "Эвотор 7.2" }], services: ["fn", "ofd"] });
    expect(next.registers).toEqual([{ model: "Эвотор 6", serial: "123" }, { model: "Эвотор 7.2" }]);
    expect(next.services).toEqual(["fn", "ofd"]);
  });
});

describe("редактирование карточек", () => {
  const company = { id: "1", section: "company", companyName: "ИП Тест", inn: "0123456789", address: "Адрес компании", note: "", services: [], registers: [] };
  it("разрешает уточнять любую модель и оба номера кассы", () => {
    expect(registerSchema.parse({ model: "АТОЛ 91Ф", brand: "АТОЛ", serial: "ЗН123", registrationNumber: "РНМ456" })).toMatchObject({ model: "АТОЛ 91Ф", serial: "ЗН123", registrationNumber: "РНМ456" });
    for (const model of REGISTER_BRANDS) expect(registerSchema.safeParse({ model }).success).toBe(true);
  });
  it("компания может быть без касс, ИНН проверяется без потери начального нуля", () => {
    expect(editClientCardSchema.parse(company)).toMatchObject({ inn: "0123456789", registers: [] });
    for (const inn of ["123", "123456789x"]) expect(editClientCardSchema.safeParse({ ...company, inn }).success).toBe(false);
  });
  it("области контакта и компании не могут перезаписать друг друга или телефон", () => {
    expect(editClientCardSchema.safeParse({ ...company, contactName: "Чужое" }).success).toBe(false);
    expect(editClientCardSchema.safeParse({ ...company, phone: "79005551234" }).success).toBe(false);
  });
  it("повторный выбор марки не добавляет кассу после уточнения модели", () => {
    const saved = { ...EMPTY_CLIENT_CARD, registers: [{ model: "АТОЛ 91Ф", brand: "АТОЛ" as const, serial: "123" }] };
    expect(mergeClientCard(saved, { registers: [{ model: "АТОЛ" }] }).registers).toEqual(saved.registers);
  });
});
