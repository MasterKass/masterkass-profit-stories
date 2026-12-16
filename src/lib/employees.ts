import { z } from "zod";
import { normalizePhone, OWNER_PHONES, roleForPhone, type Role } from "./login";

export const employeePhoneSchema = z.string().max(30).transform((value, ctx) => {
  const phone = normalizePhone(value);
  if (!phone) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Введите полный номер телефона" });
    return z.NEVER;
  }
  return phone.slice(1);
});

export const newEmployeeSchema = z.object({
  name: z.string().trim().min(2, "Введите имя сотрудника").max(100),
  phone: employeePhoneSchema.refine((phone) => !roleForPhone(`+${phone}`), "Этот номер уже используется для другой учётной записи"),
});

export type Employee = { phone: string; name: string; active: boolean; role: "engineer" };

export function isEmployeeManager(session: { phone: string; role: string } | null): boolean {
  return session?.role === "owner" && OWNER_PHONES.includes(normalizePhone(session.phone) ?? "");
}

/** All login methods and session restoration use this same canonical lookup. */
export async function resolveLoginRole(input: string, lookup: (phone: string) => Promise<{ active: boolean; role: string } | null>, clientLookup?: (phone: string) => Promise<boolean>): Promise<Role | null> {
  const phone = normalizePhone(input);
  if (!phone) return null;
  const fixed = roleForPhone(phone);
  if (fixed) return fixed;
  const employee = await lookup(phone.slice(1));
  if (employee) return employee.active && employee.role === "engineer" ? "engineer" : null;
  return clientLookup && await clientLookup(phone.slice(1)) ? "director" : null;
}