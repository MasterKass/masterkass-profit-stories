import { describe, expect, it } from "vitest";
import { defaultPipeline, nextActionState, sortTasksForList, stageFromStatus, statusForStage } from "./task-board";

describe("воронки CRM", () => {
  it("последний этап закрывает заявку, первый — новая, остальные — в работе", () => {
    expect(statusForStage("service", "closed")).toBe("done");
    expect(statusForStage("service", "new")).toBe("new");
    expect(statusForStage("sales", "invoice")).toBe("in_progress");
    expect(statusForStage("fn", "replaced")).toBe("done");
  });
  it("старые заявки попадают в свою воронку и этап", () => {
    expect(defaultPipeline({ kind: "lead", source: "site" })).toBe("sales");
    expect(defaultPipeline({ kind: "task", source: "fn" })).toBe("fn");
    expect(defaultPipeline({ kind: "task", source: "engineer" })).toBe("service");
    expect(stageFromStatus("service", "done")).toBe("closed");
  });
  it("открытая заявка без следующего шага или с просрочкой — тревога", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(nextActionState({ status: "new", nextAction: null, nextAt: null }, now)).toBe("missing");
    expect(nextActionState({ status: "in_progress", nextAction: "Позвонить", nextAt: "2026-12-10T11:00:00Z" }, now)).toBe("overdue");
    expect(nextActionState({ status: "in_progress", nextAction: "Позвонить", nextAt: "2026-12-11T11:00:00Z" }, now)).toBe("ok");
    expect(nextActionState({ status: "done", nextAction: null, nextAt: null }, now)).toBe("closed");
  });
  it("список ставит просроченные и ближайшие шаги выше выполненных", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const task = (id: string, status: string, nextAt: string | null, doneAt: string | null = null) => ({
      id, status, nextAction: nextAt ? "Позвонить" : null, nextAt, doneAt, createdAt: "2026-12-10T09:00:00Z",
    });
    const sorted = sortTasksForList([
      task("closed", "done", null, "2026-12-10T11:00:00Z"),
      task("later", "in_progress", "2026-12-10T15:00:00Z"),
      task("missing", "new", null),
      task("soon", "in_progress", "2026-12-10T13:00:00Z"),
      task("overdue", "in_progress", "2026-12-10T10:00:00Z"),
    ], now);
    expect(sorted.map((t) => t.id)).toEqual(["overdue", "missing", "soon", "later", "closed"]);
  });
});
