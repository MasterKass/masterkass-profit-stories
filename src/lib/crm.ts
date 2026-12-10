import { z } from "zod";

export type CrmContact = { id: string; name: string | null; phone: string | null; email: string | null; companyId: string | null; companyName: string | null; companyInn: string | null; deals: number; open: number };
export type CrmCompany = { id: string; name: string | null; inn: string | null; address: string | null; contacts: string[]; deals: number; open: number };
export type CrmHit = { type: "contact"; contact: CrmContact } | { type: "company"; company: CrmCompany };

export const crmQuerySchema = z.object({ q: z.string().trim().max(80).optional() });

/** Поисковые ключи: текст для имени/названия, цифры для телефона и ИНН (телефон хранится цифрами с ведущей 7). */
export function crmSearchKeys(q: string | undefined): { text: string | null; digits: string | null } {
  const s = (q ?? "").trim();
  if (!s) return { text: null, digits: null };
  let d = s.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("8")) d = `7${d.slice(1)}`;
  return { text: s.toLowerCase(), digits: d.length >= 2 ? d : null };
}
