import { describe, expect, it } from "vitest";
import { FIRST_LEAD_ACTION } from "./task-board";
import { taskCalendarEvents, taskCalendarRange, type CalendarTask } from "./calendar-tasks";

const phone = "79034021777";
const today = "2026-12-20";
const now = new Date("2026-12-20T09:00:00Z");
const task: CalendarTask = { id: "12", title: "Замена ФН", name: "Клиент", address: "Ростов", status: "new", pipeline: "fn_ofd", stage: "new", assigneePhone: `+${phone}`, nextAction: null, nextAt: null, deadline: null };
const project = (tasks: CalendarTask[], from = today, to = today, at = now) => taskCalendarEvents(tasks, phone, from, to, "Europe/Moscow", at);

describe("заявки в личном календаре мастера", () => {
  it("новая назначенная заявка сразу напоминает взять в работу сегодня", () => {
    expect(project([task])).toMatchObject([{ taskId: "12", day: today, kind: "intake", title: "Взять в работу заявку №1012" }]);
  });
  it("автоматический первый контакт не скрывает напоминание о новой заявке", () => {
    expect(project([{ ...task, nextAction: FIRST_LEAD_ACTION, nextAt: now.toISOString() }]).map((e) => e.kind)).toEqual(["intake"]);
  });
  it("короткая заявка с автоматическим звонком через 30 минут напоминает взять в работу", () => {
    const incoming = { ...task, createdAt: "2026-12-20T08:00:00Z", nextAction: "Связаться с клиентом", nextAt: "2026-12-20T08:30:00Z" };
    expect(project([incoming]).map((e) => e.kind)).toEqual(["intake"]);
    expect(project([{ ...incoming, nextAt: "2026-12-21T08:30:00Z" }], "2026-12-21", "2026-12-21").map((e) => e.kind)).toEqual(["step"]);
  });
  it("невзятая заявка переносится на текущий день без копирования", () => {
    expect(project([task], "2026-12-21", "2026-12-21", new Date("2026-12-21T09:00:00Z"))).toMatchObject([{ day: "2026-12-21", id: "task-12-intake" }]);
    expect(project([task], "2026-12-19", "2026-12-19")).toEqual([]);
    expect(project([task])).toEqual(project([task]));
  });
  it("после начала работы напоминание исчезает", () => {
    expect(project([{ ...task, status: "in_progress", stage: "processing" }])).toEqual([]);
  });
  it("назначенный звонок заменяет напоминание и попадает на свою дату", () => {
    const planned = { ...task, nextAction: "Позвонить", nextAt: "2026-12-21T08:00:00Z" };
    expect(project([planned])).toEqual([]);
    expect(project([planned], "2026-12-21", "2026-12-21")).toMatchObject([{ kind: "step", day: "2026-12-21", time: "11:00" }]);
  });
  it("смена даты шага убирает его со старого дня", () => {
    const planned = { ...task, nextAction: "Выезд", nextAt: "2026-12-22T08:00:00Z" };
    expect(project([planned], "2026-12-21", "2026-12-21")).toEqual([]);
    expect(project([planned], "2026-12-22", "2026-12-22")).toHaveLength(1);
  });
  it("чужие, неназначенные и завершённые заявки не появляются", () => {
    expect(project([{ ...task, assigneePhone: "+79000000006" }, { ...task, assigneePhone: null }, { ...task, status: "done", stage: "done" }])).toEqual([]);
  });
  it("срок без шага показывается отдельно для заявки в работе", () => {
    expect(project([{ ...task, stage: "processing", status: "in_progress", deadline: today }])).toMatchObject([{ kind: "deadline", day: today, time: null }]);
  });
  it("время около полуночи относится к местному дню", () => {
    expect(project([{ ...task, nextAction: "Выезд", nextAt: "2026-12-19T22:30:00Z" }])).toMatchObject([{ day: today, time: "01:30" }]);
  });
  it("отклоняет неверный часовой пояс и слишком большой период", () => {
    expect(taskCalendarRange.safeParse({ from: today, to: today, timeZone: "invalid" }).success).toBe(false);
    expect(taskCalendarRange.safeParse({ from: today, to: "2027-12-20", timeZone: "Europe/Moscow" }).success).toBe(false);
  });
});