import { local, usesLocalDb } from "./staff-db.server";
import type { ClientCard, ClientCardData } from "./client-cards";

/** Предпросмотр без DATABASE_URL: карточки живут только в памяти сервера, на мастеркасс.рф — в PostgreSQL Selectel. */
const memory: ClientCard[] = [];

export async function saveClientCard(d: ClientCardData): Promise<{ id: string }> {
  if (!usesLocalDb()) {
    const card: ClientCard = { id: String(memory.length + 1), companyName: d.companyName, inn: d.inn ?? null, address: d.address ?? null,
      contactName: d.contactName, phone: d.phone, email: d.email ?? null, registers: d.registers, services: d.services, note: d.note ?? null,
      createdAt: new Date().toISOString() };
    memory.unshift(card);
    return { id: card.id };
  }
  const sql = await local();
  const [r] = await sql<{ id: number }[]>`INSERT INTO mk_client_cards (company_name, inn, address, contact_name, phone, email, registers, services, note)
    VALUES (${d.companyName}, ${d.inn ?? null}, ${d.address ?? null}, ${d.contactName}, ${d.phone}, ${d.email ?? null},
      ${sql.json(d.registers)}, ${d.services}, ${d.note ?? null}) RETURNING id`;
  return { id: String(r?.id ?? "") };
}

export async function listClientCards(): Promise<ClientCard[]> {
  if (!usesLocalDb()) return memory.slice(0, 300);
  const sql = await local();
  const rows = await sql`SELECT * FROM mk_client_cards ORDER BY created_at DESC LIMIT 300`;
  return rows.map((r) => ({
    id: String(r["id"]), companyName: r["company_name"], inn: r["inn"] ?? null, address: r["address"] ?? null,
    contactName: r["contact_name"], phone: r["phone"], email: r["email"] ?? null,
    registers: (r["registers"] ?? []) as ClientCard["registers"], services: (r["services"] ?? []) as string[], note: r["note"] ?? null,
    createdAt: new Date(r["created_at"]).toISOString(),
  }));
}
