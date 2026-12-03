import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { employeePhoneSchema, isEmployeeManager, newEmployeeSchema, type Employee } from "./employees";
import { readSession } from "./session.server";
import { dbListEngineers, dbRegisterEngineer, dbSetEmployeeActive, DuplicateEmployeeError } from "./staff-db.server";

const denied = { ok: false as const, error: "Добавлять сотрудников может только «Хозяин». Войдите под своим номером." };

export const listEmployees = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  if (!isEmployeeManager(await readSession())) return denied;
  try {
    const employees: Employee[] = await dbListEngineers();
    return { ok: true as const, employees };
  } catch (e) {
    console.error("listEmployees:", e instanceof Error ? e.message : e);
    return { ok: false as const, error: "Сервер сайта сейчас не может связаться с базой, поэтому список сотрудников не загрузился. Ваш вход при этом действителен." };
  }
});

export const registerEngineer = createServerFn({ method: "POST" })
  .inputValidator((input) => newEmployeeSchema.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const session = await readSession();
    if (!session || !isEmployeeManager(session)) return denied;
    try {
      await dbRegisterEngineer(data.phone, data.name, session.phone);
      return { ok: true as const };
    } catch (e) {
      if (e instanceof DuplicateEmployeeError) return { ok: false as const, error: "Сотрудник с этим номером уже зарегистрирован" };
      console.error("registerEngineer:", e instanceof Error ? e.message : e);
      return { ok: false as const, error: "Сервер сайта сейчас не может связаться с базой, поэтому сотрудник не сохранён. Ваш вход при этом действителен." };
    }
  });

export const setEmployeeAccess = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ phone: employeePhoneSchema, active: z.boolean() }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!isEmployeeManager(await readSession())) return denied;
    try {
      if (!(await dbSetEmployeeActive(data.phone, data.active))) return { ok: false as const, error: "Не удалось изменить доступ сотрудника" };
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "Не удалось изменить доступ сотрудника" };
    }
  });