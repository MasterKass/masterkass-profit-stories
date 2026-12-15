import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), list: vi.fn(), add: vi.fn(), update: vi.fn(), complete: vi.fn(), remove: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (v: unknown): unknown => v;
  const builder = {
    inputValidator: (v: (d: unknown) => unknown) => { validate = v; return builder; },
    handler: (h: (d: { data: unknown }) => unknown) => async (input?: { data?: unknown }) => h({ data: validate(input?.data) }),
  };
  return builder;
} }));
vi.mock("./session.server", () => ({ readSession: mocks.session }));
vi.mock("./calendar.server", () => ({ listEvents: mocks.list, addEvent: mocks.add, updateEvent: mocks.update, setEventCompleted: mocks.complete, deleteEvent: mocks.remove }));
import { completeCalendarEvent, addCalendarEvent, calendarEvents, deleteCalendarEvent, updateCalendarEvent } from "./calendar.functions";

const range = { from: "2026-12-01", to: "2026-12-31" };
const id = "3f2b8c1e-6a4d-4e2b-9a57-0c1d2e3f4a5b";
beforeEach(() => { vi.clearAllMocks(); mocks.list.mockResolvedValue([]); mocks.remove.mockResolvedValue(true); mocks.update.mockResolvedValue(true); });

describe("доступ к личным календарям", () => {
  it("закрыт для гостя и ролей без календаря", async () => {
    for (const session of [null, { role: "administrator", phone: "+79000000002" }]) {
      mocks.session.mockResolvedValue(session);
      await expect(calendarEvents({ data: range })).rejects.toThrow("Нет доступа");
      await expect(addCalendarEvent({ data: { day: "2026-12-15", title: "A" } })).rejects.toThrow("Нет доступа");
      await expect(deleteCalendarEvent({ data: { id } })).rejects.toThrow("Нет доступа");
    }
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.add).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("личный: читает, меняет и удаляет только события номера из сессии", async () => {
    mocks.session.mockResolvedValue({ role: "owner", phone: "+79064525200" });
    await calendarEvents({ data: range });
    expect(mocks.list).toHaveBeenCalledWith("79064525200", "2026-12-01", "2026-12-31");
    await addCalendarEvent({ data: { day: "2026-12-15", time: "10:00", title: "Встреча" } });
    expect(mocks.add).toHaveBeenCalledWith("owner", "79064525200", { day: "2026-12-15", time: "10:00", title: "Встреча", note: null });
    await updateCalendarEvent({ data: { id, day: "2026-12-16", title: "Перенос" } });
    expect(mocks.update).toHaveBeenCalledWith("79064525200", id, { day: "2026-12-16", time: null, title: "Перенос", note: null });
    await deleteCalendarEvent({ data: { id } });
    expect(mocks.remove).toHaveBeenCalledWith("79064525200", id);
  });
  it.each(["owner", "director", "accountant", "engineer"])("один номер видит и меняет один и тот же календарь в кабинете %s", async (role) => {
    mocks.session.mockResolvedValue({ role, phone: "+7 903 402-17-77" });
    await calendarEvents({ data: range });
    expect(mocks.list).toHaveBeenCalledWith("79034021777", range.from, range.to);
    const event = { day: "2026-12-15", time: "11:00", title: "Выезд к клиенту" };
    await updateCalendarEvent({ data: { ...event, id } });
    expect(mocks.update).toHaveBeenCalledWith("79034021777", id, { ...event, note: null });
    await deleteCalendarEvent({ data: { id } });
    expect(mocks.remove).toHaveBeenCalledWith("79034021777", id);
  });
  it("чужой номер в том же кабинете получает только свой календарь", async () => {
    mocks.session.mockResolvedValue({ role: "engineer", phone: "+79000000006" });
    await calendarEvents({ data: range });
    expect(mocks.list).toHaveBeenCalledWith("79000000006", range.from, range.to);
  });
});

describe("личные отметки выполнения", () => {
  it.each(["owner", "director", "accountant", "engineer"])("%s отмечает и возвращает свои события", async (role) => {
    mocks.session.mockResolvedValue({ role, phone: "+7 900 000-00-06" });
    mocks.complete.mockResolvedValue(true);
    expect(await completeCalendarEvent({ data: { id, completed: true } })).toEqual({ ok: true });
    expect(mocks.complete).toHaveBeenCalledWith("79000000006", id, true);
    await completeCalendarEvent({ data: { id, completed: false } });
    expect(mocks.complete).toHaveBeenLastCalledWith("79000000006", id, false);
  });
  it("не даёт гостю изменять отметку", async () => {
    mocks.session.mockResolvedValue(null);
    await expect(completeCalendarEvent({ data: { id, completed: true } })).rejects.toThrow("Нет доступа");
    expect(mocks.complete).not.toHaveBeenCalled();
  });
  it("сообщает, что чужое событие не изменено", async () => {
    mocks.session.mockResolvedValue({ role: "engineer", phone: "+79000000006" });
    mocks.complete.mockResolvedValue(false);
    expect(await completeCalendarEvent({ data: { id, completed: true } })).toEqual({ ok: false });
  });
});
