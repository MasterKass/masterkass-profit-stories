import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), save: vi.fn(), list: vi.fn(), read: vi.fn(), edit: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (v: unknown): unknown => v;
  const builder = {
    inputValidator: (v: (d: unknown) => unknown) => { validate = v; return builder; },
    handler: (h: (d: { data: unknown }) => unknown) => (input?: { data?: unknown }) => h({ data: validate(input?.data) }),
  };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("./session.server", () => ({ readSession: mocks.session }));
vi.mock("./client-cards.server", () => ({ saveClientCard: mocks.save, readClientCard: mocks.read, editClientCard: mocks.edit }));
vi.mock("./client-cash.server", () => ({ listClientsWithCash: mocks.list }));
import { submitClientCard, clientCards, getClientCard, updateClientCard } from "./client-cards.functions";

beforeEach(() => { vi.clearAllMocks(); mocks.session.mockResolvedValue(null); mocks.save.mockResolvedValue({ id: "1" }); mocks.list.mockResolvedValue([]); });
const form = { companyName: "ИП Тест", contactName: "Анна", phone: "+7 900 555-12-34", registers: [{ model: "Эвотор 6" }], services: [] };
describe("самостоятельная регистрация и доступ к клиентам", () => {
  it("ловушка не создаёт карточку клиента", async () => {
    expect(await submitClientCard({ data: { ...form, consent: true, company: "bot website" } })).toEqual({ ok: true, id: "0" });
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("пустая ловушка сохраняет настоящую компанию без служебного поля", async () => {
    expect(await submitClientCard({ data: { ...form, consent: true, company: "" } })).toEqual({ ok: true, id: "1" });
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ companyName: "ИП Тест" }));
    expect(mocks.save.mock.calls[0]?.[0]).not.toHaveProperty("company");
  });
  it("отклоняет отсутствие согласия до записи", () => {
    for (const consent of [false, undefined]) expect(() => submitClientCard({ data: { ...form, consent } })).toThrow();
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("принимает самостоятельную анкету с явным согласием без входа", async () => {
    expect(await submitClientCard({ data: { ...form, consent: true } })).toEqual({ ok: true, id: "1" });
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ consent: true, phone: "79005551234" }));
  });
  it("закрывает список для гостя и клиента", async () => {
    for (const session of [null, { role: "director" }]) {
      mocks.session.mockResolvedValue(session);
      expect((await clientCards({ data: {} })).ok).toBe(false);
    }
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("разрешает мастеру и хозяину поиск клиентов", async () => {
    for (const role of ["engineer", "owner"]) {
      mocks.session.mockResolvedValue({ role });
      expect((await clientCards({ data: { q: "1001" } })).ok).toBe(true);
      expect(mocks.list).toHaveBeenCalledWith("1001");
    }
  });
});
it("мастер и хозяин не могут заполнить анкету вместо клиента", async () => {
  for (const role of ["engineer", "owner"]) {
    mocks.session.mockResolvedValue({ role });
    expect((await submitClientCard({ data: { ...form, consent: true } })).ok).toBe(false);
  }
  expect(mocks.save).not.toHaveBeenCalled();
});

const contactEdit = { id: "1", section: "contact", contactName: "Ольга", email: "olga@example.ru", contactAddress: "Ростов", contactNote: "Дополнительный телефон в заметке" };
it("чтение и редактирование закрыты для гостей, клиентов и партнёров", async () => {
  for (const role of [null, "director", "partner", "accountant", "cashier"]) {
    mocks.session.mockResolvedValue(role ? { role } : null);
    expect((await getClientCard({ data: { id: "1" } })).ok).toBe(false);
    expect((await updateClientCard({ data: contactEdit })).ok).toBe(false);
  }
  expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.edit).not.toHaveBeenCalled();
});
it("мастер и хозяин могут прочесть и изменить существующую карточку", async () => {
  mocks.read.mockResolvedValue({ id: "1" }); mocks.edit.mockResolvedValue(true);
  for (const role of ["engineer", "owner"]) {
    mocks.session.mockResolvedValue({ role });
    expect(await getClientCard({ data: { id: "1" } })).toEqual({ ok: true, card: { id: "1" } });
    expect(await updateClientCard({ data: contactEdit })).toEqual({ ok: true });
  }
  expect(mocks.edit).toHaveBeenCalledWith(contactEdit);
});
it("телефон нельзя изменить даже прямым запросом", () => {
  expect(() => updateClientCard({ data: { ...contactEdit, phone: "79005550000" } })).toThrow();
  expect(mocks.edit).not.toHaveBeenCalled();
});
it("несуществующий клиент не создаётся при редактировании", async () => {
  mocks.session.mockResolvedValue({ role: "owner" }); mocks.edit.mockResolvedValue(false);
  expect((await updateClientCard({ data: contactEdit })).ok).toBe(false);
  expect(mocks.save).not.toHaveBeenCalled();
});
