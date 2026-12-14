import { local, usesLocalDb } from "./staff-db.server";
import type { ClientCard, ClientCardData } from "./client-cards";
import { clientSearchKeys } from "./client-cards";
import type { Database } from "@/integrations/supabase/types";

type CardRow = Database["public"]["Tables"]["mk_client_cards"]["Row"];
const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export async function saveClientCard(d: ClientCardData): Promise<{ id: string }> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_client_cards").insert({
      company_name: d.companyName, inn: d.inn ?? null, address: d.address ?? null, contact_name: d.contactName,
      phone: d.phone, email: d.email ?? null, registers: d.registers, services: d.services, note: d.note ?? null,
    }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: String(data.id) };
  }
  const sql = await local();
  const [r] = await sql<{ id: number }[]>`INSERT INTO mk_client_cards (company_name, inn, address, contact_name, phone, email, registers, services, note)
    VALUES (${d.companyName}, ${d.inn ?? null}, ${d.address ?? null}, ${d.contactName}, ${d.phone}, ${d.email ?? null},
      ${sql.json(d.registers)}, ${d.services}, ${d.note ?? null}) RETURNING id`;
  if (!r) throw new Error("Client card insert returned no ID");
  return { id: String(r.id) };
}

export async function listClientCards(q = ""): Promise<ClientCard[]> {
  const { text, digits, number } = clientSearchKeys(q);
  const like = (v: string) => `%${v.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  let rows: CardRow[];
  if (!usesLocalDb()) {
    let query = (await cloud()).from("mk_client_cards").select("*");
    if (text) {
      // PostgREST quoted values prevent punctuation from becoming filter syntax.
      const pattern = JSON.stringify(like(text));
      const filters = [`company_name.ilike.${pattern}`, `contact_name.ilike.${pattern}`];
      if (digits) filters.push(`phone.like.${JSON.stringify(like(digits))}`);
      if (/^\d+$/.test(number)) {
        const id = BigInt(number) - 1000n;
        if (id > 0n && id <= 9223372036854775807n) filters.push(`id.eq.${id}`);
      }
      query = query.or(filters.join(","));
    }
    const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(300);
    if (error) throw new Error(error.message);
    rows = data ?? [];
  } else {
    const sql = await local();
    rows = await sql<CardRow[]>`SELECT * FROM mk_client_cards
    WHERE ${!text ? sql`true` : sql`lower(company_name) LIKE ${like(text)} OR lower(contact_name) LIKE ${like(text)}
      OR (id + 1000)::text = ${number}${digits ? sql` OR phone LIKE ${like(digits)}` : sql``}`}
    ORDER BY created_at DESC, id DESC LIMIT 300`;
  }
  return rows.map((r) => ({
    id: String(r["id"]), companyName: r["company_name"], inn: r["inn"] ?? null, address: r["address"] ?? null,
    contactName: r["contact_name"], phone: r["phone"], email: r["email"] ?? null,
    registers: (r["registers"] ?? []) as unknown as ClientCard["registers"], services: (r["services"] ?? []) as string[], note: r["note"] ?? null,
    createdAt: new Date(r["created_at"]).toISOString(),
  }));
}
