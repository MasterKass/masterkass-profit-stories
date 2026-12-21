import { describe, expect, it } from "vitest";
import { activeTasks, completedTasks, defaultPipeline, nextActionState, sortTasksForList, stageFromStatus, stageIds, statusForStage } from "./task-board";

describe("воронки CRM", () => {
  it("после фискализации идут подключение к сервису, выдача и обучение, затем отзыв", () => {
    expect(stageIds("sales")).toEqual(["lead", "consult", "trial_offer", "invoice", "paid", "handed", "service_connect", "handover_training", "review_request", "done"]);
    for (const stage of ["trial_offer", "handed", "service_connect", "handover_training", "review_request"]) {
      expect(statusForStage("sales", stage)).toBe("in_progress");
    }
  });
  it("только выполненная продажа попадает в завершённые и может вернуться в работу", () => {
    const task = { id: "sale", status: statusForStage("sales", "done"), doneAt: "2026-12-10T21:26:00Z", createdAt: "2026-12-10T20:00:00Z" };
    expect(task.status).toBe("done");
    expect(activeTasks([task])).toEqual([]);
    expect(completedTasks([task]).map((t) => t.id)).toEqual(["sale"]);
    const returned = { ...task, status: statusForStage("sales", "service_connect"), doneAt: null };
    expect(activeTasks([returned]).map((t) => t.id)).toEqual(["sale"]);
    expect(completedTasks([returned])).toEqual([]);
    expect(stageFromStatus("sales", "done")).toBe("done");
  });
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
  it("список ставит последнюю поступившую заявку первой, а выполненные — в конце", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const task = (id: string, status: string, createdAt: string, nextAt: string | null, doneAt: string | null = null) => ({
      id, status, nextAction: nextAt ? "Позвонить" : null, nextAt, doneAt, createdAt,
    });
    const sorted = sortTasksForList([
      task("closed", "done", "2026-12-10T11:30:00Z", null, "2026-12-10T11:40:00Z"),
      task("oldest-overdue", "in_progress", "2026-12-10T08:00:00Z", "2026-12-10T10:00:00Z"),
      task("middle-missing", "new", "2026-12-10T09:30:00Z", null),
      task("newest-lead", "new", "2026-12-10T11:55:00Z", "2026-12-10T12:25:00Z"),
    ], now);
    expect(sorted.map((t) => t.id)).toEqual(["newest-lead", "middle-missing", "oldest-overdue", "closed"]);
  });
});
