import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ query: vi.fn(), rpc: vi.fn(), local: true }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => mocks.local, local: async () => ({ begin: (fn: (tx: unknown) => unknown) => fn(mocks.query) }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
import { saveSupport } from "./support.server";
const form = { requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", name: "Анна", phone: "+79005551234", problem: "Не печатает чек", consent: true as const };
beforeEach(() => { vi.clearAllMocks(); mocks.local = true; });
describe("Сохранение обращения", () => {
  it("повторная отправка возвращает ту же задачу без второй записи", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 42 }]);
    expect(await saveSupport(form)).toBe("42");
    expect(mocks.query).toHaveBeenCalledTimes(2);
  });
  it("сохраняет проблему, согласие, ответственного Дениса и фото в одной транзакции", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
    expect(await saveSupport(form, { name: "ошибка.png", mime: "image/png", bytes: new Uint8Array([1,2]) })).toBe("42");
    const calls = mocks.query.mock.calls;
    expect(calls[3]?.slice(1)).toContain("+79034021777");
    expect(calls[3]?.slice(1)).toContain(form.problem);
    expect(calls[3]?.slice(1)).toContain(form.requestId);
    expect(Array.from(calls[3]?.[0] as TemplateStringsArray).join("")).toContain("consent_at");
    expect(calls[5]?.slice(1)).toContain("AQI=");
  });
  it("ограничивает повторные новые обращения", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 5 }]);
    await expect(saveSupport(form)).rejects.toThrow("support_rate_limit");
    expect(mocks.query).toHaveBeenCalledTimes(3);
  });
  it("черновик использует постоянное хранилище, а не фиктивный успех", async () => {
    mocks.local = false; mocks.rpc.mockResolvedValue({ data: 42, error: null });
    expect(await saveSupport(form)).toBe("42");
    expect(mocks.rpc).toHaveBeenCalledWith("mk_submit_support", expect.objectContaining({ p_request: form.requestId, p_problem: form.problem, p_assignee: "+79034021777" }));
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    await expect(saveSupport(form)).rejects.toThrow("offline");
  });
});
