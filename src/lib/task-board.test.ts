import { describe, expect, it } from "vitest";
import { canMove, doneThisMonth } from "./task-board";

describe("доска задач", () => {
  it("новую можно взять в работу или закрыть, выполненную — только вернуть в работу", () => {
    expect(canMove("new", "in_progress")).toBe(true);
    expect(canMove("done", "new")).toBe(false);
    expect(canMove("done", "in_progress")).toBe(true);
  });
  it("история месяца учитывает только выполненные в текущем месяце", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    const list = [
      { status: "done", doneAt: "2026-12-02T10:00:00Z" },
      { status: "done", doneAt: "2026-11-30T10:00:00Z" },
      { status: "in_progress", doneAt: null },
    ];
    expect(doneThisMonth(list, now)).toHaveLength(1);
  });
});
