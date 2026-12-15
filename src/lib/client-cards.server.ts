import { local, usesLocalDb } from "./staff-db.server";
import type { ClientCard, ClientCardData, ClientCardFields, ClientCardPatch, ClientRegister } from "./client-cards";
import { EMPTY_CLIENT_CARD, clientSearchKeys, mergeClientCard } from "./client-cards";
import { mergeReferralSource, referralFromSource } from "./client-referral";
import { contactPhoneKey } from "./task-board";
import type { Database, Json } from "@/integrations/supabase/types";

type CardRow = Database["public"]["Tables"]["mk_client_cards"]["Row"];
const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export type ClientCardWrite = ClientCardPatch & { phone: string; source: string };

const fieldsOf = (r: Record<string, unknown>): ClientCardFields => ({
  companyName: String(r["company_name"] ?? ""), contactName: String(r["contact_name"] ?? ""),
  inn: (r["inn"] as string | null) ?? null, address: (r["address"] as string | null) ?? null,
  email: (r["email"] as string | null) ?? null, note: (r["note"] as string | null) ?? null,
  registers: (Array.isArray(r["registers"]) ? r["registers"] : []) as ClientRegister[],
  services: (Array.isArray(r["services"]) ? r["services"] : []) as string[],
});

/** Один телефон — одна карточка: новая создаётся, существующая только дополняется (mergeClientCard). */
export async function upsertClientCard(d: ClientCardWrite): Promise<{ id: string; created: boolean }> {
  if (!usesLocalDb()) {
    const db = await cloud();
    const { data: old, error } = await db.from("mk_client_cards").select("*").eq("phone", d.phone).order("id", { ascending: true }).limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    const m = mergeClientCard(old ? fieldsOf(old) : EMPTY_CLIENT_CARD, d);
    const row = { company_name: m.companyName, contact_name: m.contactName, inn: m.inn, address: m.address, email: m.email, note: m.note,
      registers: m.registers as unknown as NonNullable<Json>, services: m.services };
    if (old) {
      const r = await db.from("mk_client_cards").update({ ...row, source: mergeReferralSource(old.source, d.source), updated_at: new Date().toISOString() }).eq("id", old.id);
      if (r.error) throw new Error(r.error.message);
      return { id: String(old.id), created: false };
    }
    const r = await db.from("mk_client_cards").insert({ ...row, phone: d.phone, source: d.source }).select("id").single();
    if (r.error) throw new Error(r.error.message);
    return { id: String(r.data.id), created: true };
  }
  const sql = await local();
  return sql.begin(async (tx) => {
    // Две одновременные заявки с одного номера не должны создать двух клиентов.
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`mk_client_card:${d.phone}`}))`;
    const [old] = await tx<Record<string, unknown>[]>`SELECT * FROM mk_client_cards WHERE phone = ${d.phone} ORDER BY id LIMIT 1`;
    const m = mergeClientCard(old ? fieldsOf(old) : EMPTY_CLIENT_CARD, d);
    if (old) {
      await tx`UPDATE mk_client_cards SET company_name = ${m.companyName}, contact_name = ${m.contactName}, inn = ${m.inn}, address = ${m.address},
        email = ${m.email}, note = ${m.note}, registers = ${tx.json(m.registers)}, services = ${m.services}, source = ${mergeReferralSource(String(old["source"] ?? "site"), d.source)}, updated_at = now() WHERE id = ${String(old["id"])}`;
      return { id: String(old["id"]), created: false };
    }
    const [r] = await tx<{ id: number }[]>`INSERT INTO mk_client_cards (company_name, inn, address, contact_name, phone, email, registers, services, note, source)
      VALUES (${m.companyName}, ${m.inn}, ${m.address}, ${m.contactName}, ${d.phone}, ${m.email}, ${tx.json(m.registers)}, ${m.services}, ${m.note}, ${d.source}) RETURNING id`;
    if (!r) throw new Error("Client card insert returned no ID");
    return { id: String(r.id), created: true };
  });
}

/** Анкета, которую клиент заполнил сам. */
export async function saveClientCard(d: ClientCardData): Promise<{ id: string }> {
  const { id } = await upsertClientCard({ phone: d.phone, companyName: d.companyName, contactName: d.contactName, inn: d.inn, address: d.address,
    email: d.email, note: d.note, registers: d.registers, services: d.services, source: "self" });
  return { id };
}

/**
 * Любая заявка с телефоном с сайта (формы с галочкой согласия) пополняет базу клиентов.
 * Сбой здесь не должен терять саму заявку, поэтому ошибка только пишется в журнал.
 */
export async function rememberSiteClient(d: { phone?: string | null | undefined; name?: string | undefined; email?: string | undefined; companyName?: string | undefined; inn?: string | undefined; source?: string | undefined }): Promise<void> {
  const phone = contactPhoneKey(d.phone);
  if (!phone) return;
  try { await upsertClientCard({ phone, contactName: d.name, email: d.email, companyName: d.companyName, inn: d.inn, source: d.source ?? "site" }); }
  catch (e) { console.error("client card from site intake failed", (e as Error).message); }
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
    createdAt: new Date(r["created_at"]).toISOString(), referringMaster: referralFromSource(r["source"]),
  }));
}
