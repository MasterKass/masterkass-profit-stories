import { local, usesLocalDb } from "./staff-db.server";
import { requisitesSchema, summarize, type BillingSummary, type Invoice, type InvoiceLine, type InvoiceStatus, type ItemKind, type PriceItem, type PriceSection, type Requisites, type VatRate } from "./billing";
import type { Json } from "@/integrations/supabase/types";

/** Хранение прайса и счетов. Доступ проверяется в billing.functions.ts; здесь только чтение и запись. */
const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const iso = (v: string | Date | null) => (v ? new Date(v).toISOString() : null);

type ItemRow = { id: number | string; section: string; kind: string; name: string; code: string; unit: string; price_kopecks: number | string | null; vat: string; note: string; active: boolean };
const ITEM_COLS = "id, section, kind, name, code, unit, price_kopecks, vat, note, active";
const toItem = (r: ItemRow): PriceItem => ({
  id: Number(r.id), section: r.section as PriceSection, kind: r.kind as ItemKind, name: r.name, code: r.code, unit: r.unit,
  priceKopecks: r.price_kopecks === null ? null : Number(r.price_kopecks), vat: r.vat as VatRate, note: r.note, active: r.active,
});

type InvoiceRow = {
  id: number | string; client_phone: string; buyer_name: string; buyer_inn: string | null; status: string; total_kopecks: number | string;
  lines: unknown; seller: unknown; comment: string; issued_at: string | Date; claimed_at: string | Date | null; paid_at: string | Date | null; cancelled_at: string | Date | null;
};
const INVOICE_COLS = "id, client_phone, buyer_name, buyer_inn, status, total_kopecks, lines, seller, comment, issued_at, claimed_at, paid_at, cancelled_at";
const toInvoice = (r: InvoiceRow): Invoice => ({
  id: Number(r.id), clientPhone: r.client_phone, buyerName: r.buyer_name, buyerInn: r.buyer_inn, status: r.status as InvoiceStatus,
  totalKopecks: Number(r.total_kopecks), lines: r.lines as InvoiceLine[], seller: r.seller as Requisites, comment: r.comment,
  issuedAt: new Date(r.issued_at).toISOString(), claimedAt: iso(r.claimed_at), paidAt: iso(r.paid_at), cancelledAt: iso(r.cancelled_at),
});
const LIST_LIMIT = 200;

export async function listPriceItems(): Promise<PriceItem[]> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_price_items").select(ITEM_COLS).order("id").limit(1000);
    if (error) throw new Error(error.message);
    return (data ?? []).map(toItem);
  }
  const sql = await local();
  return (await sql<ItemRow[]>`SELECT id, section, kind, name, code, unit, price_kopecks, vat, note, active FROM mk_price_items ORDER BY id LIMIT 1000`).map(toItem);
}

export type PriceItemWrite = Omit<PriceItem, "id" | "active"> & { id?: number | undefined };
/** null — позиции с таким номером нет. */
export async function savePriceItem(d: PriceItemWrite): Promise<PriceItem | null> {
  const row = { section: d.section, kind: d.kind, name: d.name, code: d.code, unit: d.unit, price_kopecks: d.priceKopecks, vat: d.vat, note: d.note };
  if (!usesLocalDb()) {
    const db = await cloud();
    const q = d.id
      ? db.from("mk_price_items").update({ ...row, updated_at: new Date().toISOString() }).eq("id", d.id).select(ITEM_COLS).maybeSingle()
      : db.from("mk_price_items").insert(row).select(ITEM_COLS).maybeSingle();
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data ? toItem(data) : null;
  }
  const sql = await local();
  const rows = d.id
    ? await sql<ItemRow[]>`UPDATE mk_price_items SET ${sql(row)}, updated_at = now() WHERE id = ${d.id} RETURNING id, section, kind, name, code, unit, price_kopecks, vat, note, active`
    : await sql<ItemRow[]>`INSERT INTO mk_price_items ${sql(row)} RETURNING id, section, kind, name, code, unit, price_kopecks, vat, note, active`;
  return rows[0] ? toItem(rows[0]) : null;
}

/** Позиции не удаляются: убранная из прайса остаётся в уже выставленных счетах и может вернуться. */
export async function setPriceItemActive(id: number, active: boolean): Promise<boolean> {
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_price_items").update({ active, updated_at: new Date().toISOString() }).eq("id", id).select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  const sql = await local();
  return (await sql`UPDATE mk_price_items SET active = ${active}, updated_at = now() WHERE id = ${id} RETURNING id`).length > 0;
}

export async function readRequisites(): Promise<Requisites | null> {
  let raw: unknown;
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_billing_settings").select("requisites").eq("id", 1).maybeSingle();
    if (error) throw new Error(error.message);
    raw = data?.requisites;
  } else {
    const sql = await local();
    raw = (await sql<{ requisites: unknown }[]>`SELECT requisites FROM mk_billing_settings WHERE id = 1`)[0]?.requisites;
  }
  const parsed = requisitesSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function saveRequisites(r: Requisites): Promise<void> {
  if (!usesLocalDb()) {
    const { error } = await (await cloud()).from("mk_billing_settings").upsert({ id: 1, requisites: r as NonNullable<Json>, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return;
  }
  const sql = await local();
  await sql`INSERT INTO mk_billing_settings (id, requisites) VALUES (1, ${sql.json(r)})
    ON CONFLICT (id) DO UPDATE SET requisites = EXCLUDED.requisites, updated_at = now()`;
}

export async function insertInvoice(d: { clientPhone: string; buyerName: string; buyerInn: string | null; comment: string; lines: InvoiceLine[]; seller: Requisites; totalKopecks: number; createdBy: string }): Promise<Invoice> {
  const row = { client_phone: d.clientPhone, buyer_name: d.buyerName, buyer_inn: d.buyerInn, comment: d.comment, total_kopecks: d.totalKopecks, created_by_phone: d.createdBy };
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_invoices").insert({ ...row, lines: d.lines as NonNullable<Json>, seller: d.seller as NonNullable<Json> }).select(INVOICE_COLS).single();
    if (error) throw new Error(error.message);
    return toInvoice(data);
  }
  const sql = await local();
  const [r] = await sql<InvoiceRow[]>`INSERT INTO mk_invoices ${sql({ ...row, lines: sql.json(d.lines), seller: sql.json(d.seller) })}
    RETURNING id, client_phone, buyer_name, buyer_inn, status, total_kopecks, lines, seller, comment, issued_at, claimed_at, paid_at, cancelled_at`;
  if (!r) throw new Error("Invoice insert returned no row");
  return toInvoice(r);
}

/** Все счета для владельца или только счета одного телефона для клиента. */
export async function listInvoices(clientPhone?: string): Promise<Invoice[]> {
  if (!usesLocalDb()) {
    let q = (await cloud()).from("mk_invoices").select(INVOICE_COLS);
    if (clientPhone) q = q.eq("client_phone", clientPhone);
    const { data, error } = await q.order("id", { ascending: false }).limit(LIST_LIMIT);
    if (error) throw new Error(error.message);
    return (data ?? []).map(toInvoice);
  }
  const sql = await local();
  return (await sql<InvoiceRow[]>`SELECT id, client_phone, buyer_name, buyer_inn, status, total_kopecks, lines, seller, comment, issued_at, claimed_at, paid_at, cancelled_at
    FROM mk_invoices ${clientPhone ? sql`WHERE client_phone = ${clientPhone}` : sql``} ORDER BY id DESC LIMIT ${LIST_LIMIT}`).map(toInvoice);
}

/** Меняет статус только из разрешённых состояний; с clientPhone — только в счёте этого клиента. false — счёт не найден или уже в другом статусе. */
export async function moveInvoice(id: number, from: InvoiceStatus[], to: "claimed" | "paid" | "cancelled", clientPhone?: string): Promise<boolean> {
  if (!from.length) return false;
  const column = to === "paid" ? "paid_at" : to === "claimed" ? "claimed_at" : "cancelled_at";
  if (!usesLocalDb()) {
    const at = new Date().toISOString();
    const patch = to === "paid" ? { status: to, paid_at: at } : to === "claimed" ? { status: to, claimed_at: at } : { status: to, cancelled_at: at };
    let q = (await cloud()).from("mk_invoices").update(patch).eq("id", id).in("status", from);
    if (clientPhone) q = q.eq("client_phone", clientPhone);
    const { data, error } = await q.select("id");
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
  const sql = await local();
  const rows = await sql`UPDATE mk_invoices SET status = ${to}, ${sql(column)} = now()
    WHERE id = ${id} AND status IN ${sql(from)} ${clientPhone ? sql`AND client_phone = ${clientPhone}` : sql``} RETURNING id`;
  return rows.length > 0;
}

/** Сводка по неоплаченным счетам и оплатам текущего месяца (московское время). */
export async function billingSummary(now = new Date()): Promise<BillingSummary> {
  type Row = { status: string; total_kopecks: number | string; paid_at: string | Date | null; client_phone: string };
  let rows: Row[];
  const monthAgo = new Date(now.getTime() - 32 * 86_400_000).toISOString();
  if (!usesLocalDb()) {
    const { data, error } = await (await cloud()).from("mk_invoices").select("status, total_kopecks, paid_at, client_phone")
      .or(`status.in.(issued,claimed),and(status.eq.paid,paid_at.gte.${monthAgo})`).order("id", { ascending: false }).limit(1000);
    if (error) throw new Error(error.message);
    rows = data ?? [];
  } else {
    const sql = await local();
    rows = await sql<Row[]>`SELECT status, total_kopecks, paid_at, client_phone FROM mk_invoices
      WHERE status IN ('issued','claimed') OR (status = 'paid' AND paid_at >= ${monthAgo}) ORDER BY id DESC LIMIT 5000`;
  }
  return summarize(rows.map((r) => ({ status: r.status, totalKopecks: Number(r.total_kopecks), paidAt: iso(r.paid_at), clientPhone: r.client_phone })), now);
}
