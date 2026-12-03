import { resolveLoginRole } from "./employees";
import { dbEmployeeRole } from "./staff-db.server";

export async function getLoginRole(phone: string) {
  return resolveLoginRole(phone, async (canonicalPhone) => {
    try {
      return await dbEmployeeRole(canonicalPhone);
    } catch (e) {
      console.error("Employee role lookup failed:", e instanceof Error ? e.message : e);
      return null;
    }
  });
}
