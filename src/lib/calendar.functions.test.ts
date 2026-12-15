import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), list: vi.fn(), add: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (v: unknown): unknown => v;
  const builder = {
    inputValidator: (v: (d: unknown) => unknown) => { validate = v; return builder; },
    handler: (h: (d: { data: unknown }) => unknown) => async (input?: { data?: unknown }) => h({ data: validate(input?.data) }),
  };
  return builder;
} }));
vi.mock("./session.server", () => ({ readSession: mocks.session }));
vi.mock("./calendar.server", () => ({ listEvents: mocks.list, addEvent: mocks.add, updateEvent: mocks.update, deleteEvent: mocks.remove }));
import { addCalendarEvent, calendarEvents, deleteCalendarEvent, updateCalendarEvent } from "./calendar.functions";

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
    expect(mocks.list).toHaveBeenCalledWith("owner", "79064525200", "2026-12-01", "2026-12-31");
    await addCalendarEvent({ data: { day: "2026-12-15", time: "10:00", title: "Встреча" } });
    expect(mocks.add).toHaveBeenCalledWith("owner", "79064525200", { day: "2026-12-15", time: "10:00", title: "Встреча", note: null });
    await updateCalendarEvent({ data: { id, day: "2026-12-16", title: "Перенос" } });
    expect(mocks.update).toHaveBeenCalledWith("owner", "79064525200", id, { day: "2026-12-16", time: null, title: "Перенос", note: null });
    await deleteCalendarEvent({ data: { id } });
    expect(mocks.remove).toHaveBeenCalledWith("owner", "79064525200", id);
  });
  it.each([
    { role: "director", phone: "+79000000001", normalized: "79000000001" },
    { role: "accountant", phone: "+79000000003", normalized: "79000000003" },
  ])("открыт роли $role и привязан к её кабинету и номеру", async ({ role, phone, normalized }) => {
    mocks.session.mockResolvedValue({ role, phone });
    await calendarEvents({ data: range });
    expect(mocks.list).toHaveBeenCalledWith(role, normalized, "2026-12-01", "2026-12-31");
    await addCalendarEvent({ data: { day: "2026-12-15", title: "Плановый платёж" } });
    expect(mocks.add).toHaveBeenCalledWith(role, normalized, { day: "2026-12-15", time: null, title: "Плановый платёж", note: null });
  });
  it("мастер читает, добавляет, изменяет и удаляет события только своего кабинета и номера", async () => {
    mocks.session.mockResolvedValue({ role: "engineer", phone: "+79000000006" });
    await calendarEvents({ data: range });
    expect(mocks.list).toHaveBeenCalledWith("engineer", "79000000006", range.from, range.to);
    const event = { day: "2026-12-15", time: "11:00", title: "Выезд к клиенту" };
    await addCalendarEvent({ data: event });
    expect(mocks.add).toHaveBeenCalledWith("engineer", "79000000006", { ...event, note: null });
    await updateCalendarEvent({ data: { ...event, id } });
    expect(mocks.update).toHaveBeenCalledWith("engineer", "79000000006", id, { ...event, note: null });
    await deleteCalendarEvent({ data: { id } });
    expect(mocks.remove).toHaveBeenCalledWith("engineer", "79000000006", id);
  });
});
