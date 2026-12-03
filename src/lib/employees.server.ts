import { resolveLoginRole } from "./employees";

export async function getLoginRole(phone: string) {
  return resolveLoginRole(phone, async (canonicalPhone) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin.from("mk_employee_roles")
        .select("role, mk_employees!inner(active)").eq("employee_phone", canonicalPhone).maybeSingle();
      if (error) { console.error("Employee role lookup failed:", error.message); return null; }
      return data ? { role: data.role, active: data.mk_employees.active } : null;
    } catch {
      return null;
    }
  });
}