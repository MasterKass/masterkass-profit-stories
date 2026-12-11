import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ query: vi.fn(), log: vi.fn() }));
vi.mock("./staff-db.server", () => ({
  usesLocalDb: () => true,
  local: async () => Object.assign(db.query, { begin: (fn: (tx: unknown) => unknown) => fn(db.query) }),
}));
vi.mock("./task-board.server", () => ({ logEvent: db.log }));
import { addTask } from "./tasks.server";

describe("ответственный входящей заявки", () => {
  beforeEach(() => { db.query.mockReset(); db.log.mockReset(); db.query.mockResolvedValue([{ id: 1048 }]); });
  it.each(["lead", "task"] as const)("закрепляет %s за Денисом и сохраняет исходную историю", async (kind) => {
    expect(await addTask({ kind, title: "Касса не печатает", source: "site", description: "Ирина сообщила о застрявшей ленте" })).toEqual({ ok: true, id: "1048" });
    const insert = db.query.mock.calls.find((c) => Array.from(c[0] as TemplateStringsArray).join("").includes("INSERT INTO mk_tasks"));
    expect(insert?.slice(1)).toContain("+79034021777");
    expect(db.log).toHaveBeenCalledWith("1048", "Система", "Заявка поступила: С сайта. Первичная обработка AI. Ирина сообщила о застрявшей ленте");
  });
});