import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), resolve: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = async (d: unknown): Promise<unknown> => d;
  const b = { inputValidator: (v: typeof validate) => { validate = v; return b; }, handler: (h: (d: { data: unknown }) => unknown) => async (input?: { data?: unknown }) => h({ data: await validate(input?.data) }) };
  return b;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("./session.server", () => ({ readSession: m.session }));
vi.mock("./client-referral.server", () => ({ resolveClientInvitation: m.resolve }));
vi.mock("./support.server", () => ({ saveSupport: m.save }));
vi.mock("./points.server", () => ({ listPoints: vi.fn(), pointState: vi.fn() }));
vi.mock("./evotor-accounts.server", () => ({ devicesForPhones: vi.fn() }));
import { submitSupport } from "./support.functions";
import { addPoint } from "./points.functions";
const form = (consent = true, ref = "a".repeat(64)) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", category: "malfunction", phone: "+79009991234", consent: String(consent), ref })) data.set(k, v);
  return data;
};
beforeEach(() => { vi.clearAllMocks(); m.session.mockResolvedValue(null); m.save.mockResolvedValue("42"); m.resolve.mockResolvedValue({ phone: "+79034021777", name: "Денис Иващенко" }); });
it("короткий запрос без имени проверяет приглашение до сохранения", async () => {
  expect(await submitSupport({ data: form() })).toEqual({ ok: true, id: "42" });
  expect(m.resolve).toHaveBeenCalledWith("a".repeat(64));
  expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ name: "", consent: true }), undefined, { phone: "+79034021777", name: "Денис Иващенко" });
});
it("не сохраняет запрос без согласия", async () => {
  await expect(submitSupport({ data: form(false) })).rejects.toThrow();
  expect(m.save).not.toHaveBeenCalled();
});
it("не принимает подменённое или неактивное приглашение", async () => {
  m.resolve.mockRejectedValue(new Error("Invalid master invitation"));
  expect((await submitSupport({ data: form() })).ok).toBe(false);
  expect(m.save).not.toHaveBeenCalled();
});
it("мастер и хозяин не отправляют согласие за клиента", async () => {
  for (const role of ["engineer", "owner"]) {
    m.session.mockResolvedValue({ role });
    expect((await submitSupport({ data: form() })).ok).toBe(false);
  }
  expect(m.save).not.toHaveBeenCalled();
});
it("партнёр не отправляет запрос по своей ссылке за клиента", async () => {
  m.session.mockResolvedValue({ role: "partner" });
  expect((await submitSupport({ data: form() })).ok).toBe(false);
  expect(m.save).not.toHaveBeenCalled();
});
it("старый ручной вызов подключения отклоняется для всех", async () => {
  for (const session of [null, { role: "engineer" }, { role: "owner" }]) {
    m.session.mockResolvedValue(session);
    expect((await addPoint({ data: { phone: "+79009991234", name: "Магазин", evotorAccount: "exists" } })).ok).toBe(false);
  }
});
