// Касса клиента в карточке: статус подключения и кассы Эвотора по телефону клиента.
import { linkState } from "./points";
import type { ClientCard, ClientCash } from "./client-cards";
import { listClientCards, upsertClientCard } from "./client-cards.server";
import { devicesForPhones } from "./evotor-accounts.server";
import { local, usesLocalDb } from "./staff-db.server";

const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
type Sub = { client_phone: string; status: string | null; evotor_user_id: string | null };
type Point = { client_phone: string; name: string; owner_name: string | null; address: string | null };

/** Статус кассы есть только у клиента с записью о подключении; остальные карточки остаются без отметки. */
export async function cashForPhones(phones: string[]): Promise<Record<string, ClientCash>> {
  const out: Record<string, ClientCash> = {};
  if (!phones.length) return out;
  let subs: Sub[];
  if (usesLocalDb()) {
    const sql = await local();
    subs = await sql<Sub[]>`SELECT client_phone, status, evotor_user_id FROM mk_subscriptions WHERE client_phone IN ${sql(phones)}`;
  } else {
    const { data, error } = await (await cloud()).from("mk_subscriptions").select("client_phone, status, evotor_user_id").in("client_phone", phones);
    if (error) throw new Error(error.message);
    subs = data ?? [];
  }
  for (const s of subs) out[s.client_phone] = { state: linkState(s), devices: [] };
  const connected = Object.keys(out).filter((p) => out[p]?.state === "connected");
  const devices = await devicesForPhones(connected);
  for (const p of connected) out[p] = { state: "connected", devices: (devices[p] ?? []).map((d) => ({ name: d.name, model: d.model, serial: d.serial })) };
  return out;
}

/**
 * Точки, заведённые до перехода на ссылки, становятся карточками клиентов: одна точка — один клиент по телефону.
 * Карточка только дополняется (upsertClientCard), поэтому повторный вызов ничего не меняет.
 */
export async function importPointClients(): Promise<number> {
  let points: Point[];
  if (usesLocalDb()) {
    const sql = await local();
    points = await sql<Point[]>`SELECT DISTINCT ON (p.client_phone) p.client_phone, p.name, p.owner_name, p.address FROM mk_points p
      WHERE NOT EXISTS (SELECT 1 FROM mk_client_cards c WHERE c.phone = p.client_phone AND c.company_name <> '')
      ORDER BY p.client_phone, p.created_at DESC LIMIT 100`;
  } else {
    const db = await cloud();
    const { data, error } = await db.from("mk_points").select("client_phone, name, owner_name, address").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    const latest = new Map<string, Point>();
    for (const p of data ?? []) if (!latest.has(p.client_phone)) latest.set(p.client_phone, p);
    if (!latest.size) return 0;
    const { data: cards, error: cardError } = await db.from("mk_client_cards").select("phone, company_name").in("phone", [...latest.keys()]);
    if (cardError) throw new Error(cardError.message);
    for (const c of cards ?? []) if (c.company_name) latest.delete(c.phone);
    points = [...latest.values()];
  }
  let added = 0;
  for (const p of points) {
    if (!/^7\d{10}$/.test(p.client_phone) || !p.name.trim()) continue;
    await upsertClientCard({ phone: p.client_phone, companyName: p.name, contactName: p.owner_name ?? undefined, address: p.address, source: "point" });
    added += 1;
  }
  return added;
}

/** Список клиентов для мастера: карточки вместе со статусом кассы. Сбой статуса не прячет самих клиентов. */
export async function listClientsWithCash(q = ""): Promise<ClientCard[]> {
  try { await importPointClients(); } catch (e) { console.error("point clients", (e as Error).message); }
  const cards = await listClientCards(q);
  let cash: Record<string, ClientCash> = {};
  try { cash = await cashForPhones([...new Set(cards.map((c) => c.phone))]); } catch (e) { console.error("client cash", (e as Error).message); }
  return cards.map((c) => ({ ...c, cash: cash[c.phone] ?? null }));
}
