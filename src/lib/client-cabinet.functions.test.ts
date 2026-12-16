import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), role: vi.fn(), load: vi.fn(), save: vi.fn(), header: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (d: unknown): unknown => d;
  const b = { inputValidator: (v: typeof validate) => { validate = v; return b; }, handler: (h: (d: { data: unknown }) => unknown) => async (input?: { data?: unknown }) => h({ data: validate(input?.data) }) };
  return b;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: m.header }));
vi.mock("./session.server", () => ({ readSession: m.session, demoAllowed: () => false }));
vi.mock("./employees.server", () => ({ getLoginRole: m.role }));
vi.mock("./client-cabinet.server", () => ({ loadClientCabinet: m.load }));
vi.mock("./support.server", () => ({ saveSupport: m.save }));
import { getClientCabinet, submitClientSupport } from "./client-cabinet.functions";
const request = { requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", category: "malfunction", consent: true };
beforeEach(() => {
  vi.clearAllMocks(); m.session.mockResolvedValue({ phone: "+79185550101", role: "director" });
  m.role.mockResolvedValue("director"); m.load.mockResolvedValue({ name: "Анна", phone: "+79185550101", point: null, tariff: null }); m.save.mockResolvedValue("42");
});
it("клиент без тарифа читает только свою карточку", async () => {
  expect((await getClientCabinet()).ok).toBe(true);
  expect(m.load).toHaveBeenCalledWith("+79185550101");
  expect(m.header).toHaveBeenCalledWith("Cache-Control", "no-store");
});
it("новая заявка принадлежит телефону сессии, а не подставленному телефону", async () => {
  expect(await submitClientSupport({ data: { ...request, phone: "+79185550202", name: "Другой" } })).toEqual({ ok: true, id: "42" });
  expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ phone: "+79185550101", name: "Анна", problem: "Неполадки с кассой" }));
});
it("без отдельного согласия заявка не сохраняется", async () => {
  await expect(submitClientSupport({ data: { ...request, consent: false } })).rejects.toThrow();
  expect(m.save).not.toHaveBeenCalled();
});
it("посетитель, мастер и партнёр не могут читать кабинет и отправлять заявки за клиента", async () => {
  for (const s of [null, { phone: "+79185550101", role: "engineer" }, { phone: "+79185550101", role: "partner" }]) {
    m.session.mockResolvedValue(s);
    expect((await getClientCabinet()).ok).toBe(false);
    expect((await submitClientSupport({ data: request })).ok).toBe(false);
  }
  expect(m.save).not.toHaveBeenCalled(); expect(m.load).not.toHaveBeenCalled();
});
it("владелец открывает кабинет клиента и отправляет заявку только по своему телефону", async () => {
  m.session.mockResolvedValue({ phone: "+79064525200", role: "owner" }); m.role.mockResolvedValue("owner");
  const cabinet = await getClientCabinet();
  expect(cabinet.ok).toBe(true);
  expect(cabinet.ok && cabinet.demo).toBe(false);
  expect(m.load).toHaveBeenCalledWith("+79064525200");
  expect((await submitClientSupport({ data: { ...request, phone: "+79185550202" } })).ok).toBe(true);
  expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ phone: "+79064525200" }));
});
it("утратившая клиентский доступ сессия не может отправлять заявку", async () => {
  m.role.mockResolvedValue(null);
  expect((await submitClientSupport({ data: request })).ok).toBe(false);
  expect(m.save).not.toHaveBeenCalled();
});
it("ошибка сохранения не выглядит успешной отправкой", async () => {
  m.save.mockRejectedValue(new Error("database unavailable"));
  expect((await submitClientSupport({ data: request })).ok).toBe(false);
});
