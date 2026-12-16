import { resolveLoginRole } from "./employees";
import { normalizePhone, OWNER_NAMES } from "./login";
import { dbEmployeeRole } from "./staff-db.server";

export async function getLoginRole(phone: string) {
  return resolveLoginRole(phone, async (canonicalPhone) => {
    try {
      return await dbEmployeeRole(canonicalPhone);
    } catch (e) {
      console.error("Employee role lookup failed:", e instanceof Error ? e.message : e);
      return { active: false, role: "engineer" };
    }
  }, async (key) => {
    try {
      const { isKnownClient } = await import("./client-cabinet.server");
      return await isKnownClient(key);
    } catch (e) {
      console.error("Client login lookup failed:", e instanceof Error ? e.message : e);
      return false;
    }
  });
}

/** Имя для шапки кабинета: владельцу — из списка владельцев, мастеру — из его карточки сотрудника. */
export async function getDisplayName(phone: string): Promise<string | null> {
  const canonical = normalizePhone(phone);
  if (!canonical) return null;
  const owner = OWNER_NAMES[canonical];
  if (owner) return owner;
  try {
    const employee = await dbEmployeeRole(canonical.slice(1));
    return employee?.active ? employee.name : null;
  } catch (e) {
    console.error("Employee name lookup failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
