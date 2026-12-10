import { local, usesLocalDb } from "./staff-db.server";
import { crmSearchKeys, type CrmCompany, type CrmContact } from "./crm";

const like = (s: string) => `%${s.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

export async function listContacts(q?: string, limit = 200): Promise<CrmContact[] | null> {
  if (!usesLocalDb()) return null;
  const sql = await local();
  const { text, digits } = crmSearchKeys(q);
  const rows = await sql`
    SELECT ct.id, ct.name, ct.phone, ct.email, ct.company_id, co.name AS company_name, co.inn AS company_inn,
      (SELECT count(*) FROM mk_tasks t WHERE t.contact_id = ct.id)::int AS deals,
      (SELECT count(*) FROM mk_tasks t WHERE t.contact_id = ct.id AND t.status <> 'done')::int AS open
    FROM mk_crm_contacts ct LEFT JOIN mk_crm_companies co ON co.id = ct.company_id
    WHERE ${text === null ? sql`true` : sql`(lower(coalesce(ct.name,'')) LIKE ${like(text)} OR lower(coalesce(ct.email,'')) LIKE ${like(text)} OR lower(coalesce(co.name,'')) LIKE ${like(text)}${digits ? sql` OR ct.phone LIKE ${like(digits)}` : sql``})`}
    ORDER BY ct.updated_at DESC LIMIT ${limit}`;
  return rows.map((r) => ({
    id: String(r["id"]), name: r["name"] ?? null, phone: r["phone"] ?? null, email: r["email"] ?? null,
    companyId: r["company_id"] == null ? null : String(r["company_id"]), companyName: r["company_name"] ?? null, companyInn: r["company_inn"] ?? null,
    deals: Number(r["deals"]), open: Number(r["open"]),
  }));
}

export async function listCompanies(q?: string, limit = 200): Promise<CrmCompany[] | null> {
  if (!usesLocalDb()) return null;
  const sql = await local();
  const { text, digits } = crmSearchKeys(q);
  const rows = await sql`
    SELECT co.id, co.name, co.inn, co.address,
      coalesce((SELECT array_agg(coalesce(ct.name, '+' || ct.phone)) FROM mk_crm_contacts ct WHERE ct.company_id = co.id), '{}') AS contacts,
      (SELECT count(*) FROM mk_tasks t WHERE t.company_id = co.id)::int AS deals,
      (SELECT count(*) FROM mk_tasks t WHERE t.company_id = co.id AND t.status <> 'done')::int AS open
    FROM mk_crm_companies co
    WHERE ${text === null ? sql`true` : sql`(lower(coalesce(co.name,'')) LIKE ${like(text)} OR lower(coalesce(co.address,'')) LIKE ${like(text)}${digits ? sql` OR co.inn LIKE ${like(digits)}` : sql``})`}
    ORDER BY co.updated_at DESC LIMIT ${limit}`;
  return rows.map((r) => ({
    id: String(r["id"]), name: r["name"] ?? null, inn: r["inn"] ?? null, address: r["address"] ?? null,
    contacts: (r["contacts"] as (string | null)[]).filter((x): x is string => !!x), deals: Number(r["deals"]), open: Number(r["open"]),
  }));
}
