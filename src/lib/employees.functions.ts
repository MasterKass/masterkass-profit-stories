import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { employeePhoneSchema, isEmployeeManager, newEmployeeSchema, type Employee } from "./employees";
import { readSession } from "./session.server";

const denied = { ok: false as const, error: "Добавлять сотрудников может только «Хозяин». Войдите под своим номером." };

export const listEmployees = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  if (!isEmployeeManager(await readSession())) return denied;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("mk_employee_roles")
      .select("employee_phone, role, mk_employees!inner(name, active, created_at)")
      .order("employee_phone").limit(200);
    if (error) return { ok: false as const, error: "Не удалось загрузить сотрудников из базы. Попробуйте ещё раз." };
    const employees: Employee[] = (data ?? []).filter((row) => row.role === "engineer").map((row) => ({
      phone: row.employee_phone, name: row.mk_employees.name, active: row.mk_employees.active, role: "engineer",
    }));
    return { ok: true as const, employees };
  } catch {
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
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.rpc("mk_register_engineer", {
        p_phone: data.phone, p_name: data.name, p_created_by_phone: session.phone,
      });
      if (error) return { ok: false as const, error: error.code === "23505" ? "Сотрудник с этим номером уже зарегистрирован" : "Не удалось сохранить сотрудника. Попробуйте ещё раз." };
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "Сервер сайта сейчас не может связаться с базой, поэтому сотрудник не сохранён. Ваш вход при этом действителен." };
    }
  });

export const setEmployeeAccess = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ phone: employeePhoneSchema, active: z.boolean() }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    if (!isEmployeeManager(await readSession())) return denied;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: employee, error } = await supabaseAdmin.from("mk_employees")
        .update({ active: data.active }).eq("phone", data.phone).select("phone").maybeSingle();
      if (error || !employee) return { ok: false as const, error: "Не удалось изменить доступ сотрудника" };
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "Не удалось изменить доступ сотрудника" };
    }
  });