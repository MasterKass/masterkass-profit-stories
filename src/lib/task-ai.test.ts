import { describe, expect, it } from "vitest";
import { parseAiPlan } from "./task-ai";

const tasks = [{ id: "7", pipeline: "fn" as const, stage: "signal" }];
const masters = ["+79034021777"];

describe("AI-помощник мастера", () => {
  it("переносит существующую задачу на этап её же воронки и ставит следующий шаг", () => {
    const p = parseAiPlan(JSON.stringify({ taskId: "1007", pipeline: "sales", stage: "agreed", note: "Договорились о замене", nextAction: "Выезд с новым ФН", nextAt: "2026-12-12T11:00:00+03:00", assigneePhone: "+79034021777" }), tasks, masters);
    expect(p?.taskId).toBe("7");
    expect(p?.pipeline).toBe("fn");
    expect(p?.stage).toBe("agreed");
    expect(p?.nextAt).toBe("2026-12-12T08:00:00.000Z");
  });
  it("не принимает этап, которого нет в воронке, и мастера не из списка", () => {
    const p = parseAiPlan(JSON.stringify({ taskId: "1007", stage: "paid", note: "Позвонил", assigneePhone: "+79990000000" }), tasks, masters);
    expect(p?.stage).toBe("");
    expect(p?.assigneePhone).toBe("");
  });
  it("без найденной задачи создаёт новую только с названием", () => {
    expect(parseAiPlan(JSON.stringify({ taskId: "99", title: "" }), tasks, masters)).toBeNull();
    expect(parseAiPlan(JSON.stringify({ taskId: "99", title: "Счёт на кассу", pipeline: "sales" }), tasks, masters)?.taskId).toBeNull();
  });
  it("следующий шаг без даты не сохраняется", () => {
    const p = parseAiPlan(JSON.stringify({ taskId: "1007", note: "Позвонил", nextAction: "Перезвонить", nextAt: "" }), tasks, masters);
    expect(p?.nextAction).toBe("");
  });
});
