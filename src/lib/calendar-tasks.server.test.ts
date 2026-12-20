import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ localMode: false, sql: vi.fn(), query: {} as Record<string, ReturnType<typeof vi.fn>>, from: vi.fn() }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => m.localMode, local: async () => m.sql }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: m.from } }));
import { listTaskCalendar } from "./calendar-tasks.server";

const row = { id: 12, title: "Замена ФН", name: "Клиент", address: null, status: "new", pipeline: "fn_ofd", stage: "new", assignee_phone: "+79034021777", next_action: "Связаться с клиентом", next_at: "2026-12-20T08:30:00Z", created_at: "2026-12-20T08:00:00Z", deadline: null, kind: "task", source: "site" };
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-20T09:00:00Z"));
  m.query = {};
  for (const key of ["select", "eq", "neq", "or", "order"]) m.query[key] = vi.fn(() => m.query);
  m.query["limit"] = vi.fn(async () => ({ data: [row], error: null }));
  m.from.mockReturnValue(m.query); m.sql.mockResolvedValue([row]);
});

describe("чтение календаря заявок в двух хранилищах", () => {
  it("Cloud фильтрует по ответственному до ограничения и возвращает напоминание", async () => {
    m.localMode = false;
    expect(await listTaskCalendar("79034021777", "2026-12-20", "2026-12-20", "Europe/Moscow")).toMatchObject([{ kind: "intake", taskId: "12" }]);
    expect(m.query["eq"]).toHaveBeenCalledWith("assignee_phone", "+79034021777");
    expect(m.query["neq"]).toHaveBeenCalledWith("status", "done");
    expect(m.query["limit"]).toHaveBeenCalledWith(501);
    expect(m.query["or"]?.mock.calls[0]?.[0]).toContain("status.eq.new");
  });
  it("Selectel применяет тот же номер и ту же проекцию без записи событий", async () => {
    m.localMode = true;
    expect(await listTaskCalendar("79034021777", "2026-12-20", "2026-12-20", "Europe/Moscow")).toMatchObject([{ kind: "intake", taskId: "12" }]);
    const call = m.sql.mock.calls[0];
    expect(call?.[1]).toBe("+79034021777");
    expect(Array.from(call?.[0] as TemplateStringsArray).join("?")).toContain("WHERE assignee_phone = ? AND status <> 'done'");
    expect(m.sql).toHaveBeenCalledTimes(1);
  });
  it("не отбрасывает незаметно заявки при превышении лимита", async () => {
    m.localMode = false;
    m.query["limit"]?.mockResolvedValueOnce({ data: Array.from({ length: 501 }, () => row), error: null });
    await expect(listTaskCalendar("79034021777", "2026-12-20", "2026-12-20", "Europe/Moscow")).rejects.toThrow("Слишком много заявок");
  });
});