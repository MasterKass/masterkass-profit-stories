import { describe, expect, it } from "vitest";
import { calendarDayStates, completionSchema, pendingEventCount, eventSchema, monthGrid, sortEvents } from "./calendar";

describe("календарь событий", () => {
  it("строит месяц целыми неделями с понедельника", () => {
    const dec = monthGrid(2026, 11);
    expect(dec[0]).toBe("2026-11-30");
    expect(dec.at(-1)).toBe("2027-01-03");
    expect(dec).toHaveLength(35);
    expect(monthGrid(2026, 1)).toHaveLength(35); // февраль 2026 начинается в воскресенье
    expect(monthGrid(2027, 1)).toHaveLength(28); // февраль 2027 — ровно четыре недели
  });
  it("в событии обязательны только день и название", () => {
    expect(eventSchema.parse({ day: "2026-12-15", title: " Встреча " })).toEqual({ day: "2026-12-15", time: null, title: "Встреча", note: null });
    expect(eventSchema.parse({ day: "2026-12-15", time: "09:30", title: "Звонок", note: "Обсудить тариф" }).time).toBe("09:30");
    expect(() => eventSchema.parse({ day: "2026-12-15", title: "   " })).toThrow();
  });
  it("отклоняет несуществующую дату и неверное время", () => {
    expect(() => eventSchema.parse({ day: "2026-02-30", title: "A" })).toThrow();
    expect(() => eventSchema.parse({ day: "2026-12-15", time: "25:00", title: "A" })).toThrow();
  });
  it("показывает события дня по времени, без времени — первыми", () => {
    const list = sortEvents([
      { day: "2026-12-15", time: "14:00", title: "Б" },
      { day: "2026-12-15", time: null, title: "А" },
      { day: "2026-12-15", time: "09:00", title: "В" },
    ]);
    expect(list.map((e) => e.title)).toEqual(["А", "В", "Б"]);
  });
});

describe("отметки выполнения", () => {
  it("уменьшает число дел с трёх до двух после выполнения", () => {
    const events = [{ completed: false }, { completed: false }, { completed: false }];
    expect(pendingEventCount(events)).toBe(3);
    events[0]!.completed = true;
    expect(pendingEventCount(events)).toBe(2);
  });
  it("не считает выполненные, возвращает дело при снятии отметки", () => {
    const events = [{ completed: true }];
    expect(pendingEventCount(events)).toBe(0);
    events[0]!.completed = false;
    expect(pendingEventCount(events)).toBe(1);
    expect(pendingEventCount([])).toBe(0);
  });
  it("принимает только явную булеву отметку", () => {
    const id = "3f2b8c1e-6a4d-4e2b-9a57-0c1d2e3f4a5b";
    expect(completionSchema.parse({ id, completed: true })).toEqual({ id, completed: true });
    expect(completionSchema.safeParse({ id, completed: "false" }).success).toBe(false);
  });
});

describe("состояние дня календаря", () => {
  it("остаётся незавершённым, если хотя бы одно событие или задача не выполнены", () => {
    for (const completed of [[true, false], [false, true]]) {
      expect(calendarDayStates(completed.map((value) => ({ day: "2026-12-20", completed: value }))).get("2026-12-20")).toBe("pending");
    }
  });
  it("становится выполненным только после всех отметок и возвращается при снятии отметки", () => {
    const events = [{ day: "2026-12-20", completed: true }, { day: "2026-12-20", completed: true }];
    expect(calendarDayStates(events).get("2026-12-20")).toBe("completed");
    events[1]!.completed = false;
    expect(calendarDayStates(events).get("2026-12-20")).toBe("pending");
  });
  it("не отмечает пустой день и считает дни независимо, включая задачи", () => {
    const events = [{ day: "2026-12-20", completed: true }, { day: "2026-12-21", completed: false, taskId: "13" }];
    const states = calendarDayStates(events);
    expect(states.get("2026-12-20")).toBe("completed");
    expect(states.get("2026-12-21")).toBe("pending");
    expect(states.has("2026-12-22")).toBe(false);
    expect(calendarDayStates([]).size).toBe(0);
  });
});
