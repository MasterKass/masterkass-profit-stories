import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ query: {} as Record<string, ReturnType<typeof vi.fn>>, from: vi.fn() }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => false, dbListEngineers: async () => [] }));
vi.mock("./employees.server", () => ({ getDisplayName: async () => null }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: m.from } }));
import { listBoard, getTask, listEvents } from "./task-board.server";
beforeEach(() => {
  vi.clearAllMocks();
  m.query = {};
  for (const key of ["select","gte","or","order","eq"]) m.query[key] = vi.fn(() => m.query);
  m.query["limit"] = vi.fn(async () => ({ data: [], error: null }));
  m.query["maybeSingle"] = vi.fn(async () => ({ data: null, error: null }));
  m.from.mockReturnValue(m.query);
});
describe("Обращения в черновике", () => {
  it("мастер получает только свои и неназначенные задачи", async () => {
    expect(await listBoard("79034021777",false)).toEqual([]);
    expect(m.query["or"]).toHaveBeenCalledWith("assignee_phone.is.null,assignee_phone.eq.+79034021777");
  });
  it("хозяин видит общую очередь", async () => {
    await listBoard("+79064525200",true);
    expect(m.query["or"]).not.toHaveBeenCalled();
  });
  it("карточка и история читаются по одному номеру задачи", async () => {
    await getTask("42"); expect(m.query["eq"]).toHaveBeenCalledWith("id",42);
    await listEvents("42"); expect(m.query["eq"]).toHaveBeenCalledWith("task_id",42);
  });
});
