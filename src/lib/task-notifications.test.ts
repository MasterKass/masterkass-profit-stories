import { describe, expect, it } from "vitest";
import { taskNotices } from "./task-notifications";
import { demoTasks } from "./task-board-demo";
import type { BoardTask } from "./task-board";

const base = demoTasks()[0];
if (!base) throw new Error("Missing task fixture");
const task: BoardTask = { ...base, id: "1", pipeline: "service", stage: "assigned", status: "in_progress", assigneePhone: "+79034021777", nextAction: "Позвонить", nextAt: "2026-12-10T20:00:00Z" };
const now = new Date("2026-12-10T20:53:00Z");
describe("уведомления мастеру", () => {
  it("назначенная заявка на обработке AI не тревожит мастера даже с просроченным шагом", () => {
    expect(taskNotices([{ ...task, stage: "new" }], "+79034021777", false, now)).toEqual([]);
  });
  it("Денис получает назначение своей задачи", () => {
    expect(taskNotices([task], "79034021777", false, now).map((n) => n.kind)).toContain("assigned");
  });
  it("другой мастер не получает чужое назначение", () => {
    expect(taskNotices([task], "+79181234567", false, now)).toEqual([]);
  });
  it("Анастасия как владелец видит назначения мастеров, не становясь ответственной", () => {
    expect(taskNotices([task], "+79064525200", true, now)).toHaveLength(2);
    expect(task.assigneePhone).toBe("+79034021777");
  });
  it("прошедший срок следующего шага даёт отдельное уведомление", () => {
    expect(taskNotices([task], "+79034021777", false, now).map((n) => n.kind)).toEqual(["overdue", "assigned"]);
  });
  it("будущий срок не даёт тревоги", () => {
    expect(taskNotices([{ ...task, nextAt: "2026-12-11T10:00:00Z" }], "+79034021777", false, now).map((n) => n.kind)).toEqual(["assigned"]);
  });
  it("завершённая задача исчезает из уведомлений", () => {
    expect(taskNotices([{ ...task, status: "done" }], "+79034021777", false, now)).toEqual([]);
  });
  it("задача без мастера не создаёт личного уведомления", () => {
    expect(taskNotices([{ ...task, assigneePhone: null }], "+79034021777", true, now)).toEqual([]);
  });
  it("перенос срока создаёт новый ключ, повторный опрос сохраняет прежний", () => {
    const notices = taskNotices([task], "+79034021777", false, now);
    expect(taskNotices([task], "+79034021777", false, now)).toEqual(notices);
    expect(taskNotices([{ ...task, nextAt: "2026-12-10T19:00:00Z" }], "+79034021777", false, now)[0]?.id).not.toBe(notices[0]?.id);
  });
});