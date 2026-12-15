import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), save: vi.fn(), list: vi.fn() }));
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
vi.mock("./client-cards.server", () => ({ saveClientCard: mocks.save }));
vi.mock("./client-cash.server", () => ({ listClientsWithCash: mocks.list }));
import { submitClientCard, clientCards } from "./client-cards.functions";

beforeEach(() => { vi.clearAllMocks(); mocks.session.mockResolvedValue(null); mocks.save.mockResolvedValue({ id: "1" }); mocks.list.mockResolvedValue([]); });
const form = { companyName: "ИП Тест", contactName: "Анна", phone: "+7 900 555-12-34", registers: [{ model: "Эвотор 6" }], services: [] };
describe("самостоятельная регистрация и доступ к клиентам", () => {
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
