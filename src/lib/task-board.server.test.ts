import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("./staff-db.server", () => ({
  local: async () => db.query,
  usesLocalDb: () => true,
}));

import { createOwnTask, getTask, listBoard } from "./task-board.server";

describe("ИНН в сохранённой заявке", () => {
  beforeEach(() => db.query.mockReset());

  it("записывает ИНН отдельным полем и возвращает его в карточке и списке", async () => {
    const inn = "0123456789";
    db.query.mockResolvedValueOnce([{ id: 42 }]);
    expect(await createOwnTask({ title: "Выезд", inn }, "79000000000")).toBe("42");
    const call = db.query.mock.calls[0];
    if (!call) throw new Error("Запись не выполнена");
    expect(Array.from(call[0] as TemplateStringsArray).join("?")).toContain("name, inn, address");
    expect(call[5]).toBe(inn);

    const row = { id: 42, kind: "task", status: "new", title: "Выезд", source: "engineer", inn, created_at: "2026-12-07T12:00:00Z" };
    db.query.mockResolvedValueOnce([row]);
    expect((await getTask("42"))?.inn).toBe(inn);
    db.query.mockResolvedValueOnce([row]);
    expect((await listBoard("79000000000", false))?.[0]?.inn).toBe(inn);
  });

  it("возвращает пустое значение для прежних заявок без ИНН", async () => {
    db.query.mockResolvedValueOnce([{ id: 1, kind: "task", status: "new", title: "Выезд", source: "engineer", created_at: "2026-12-07T12:00:00Z" }]);
    expect((await getTask("1"))?.inn).toBeNull();
  });
});