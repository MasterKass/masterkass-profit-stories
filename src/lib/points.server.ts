import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { saveClient } from "./clients.server";
import { linkState, type LinkState } from "./points";
import { local, usesLocalDb } from "./staff-db.server";

export type PointRow = { id: string; clientPhone: string; ownerName: string | null; name: string; address: string | null; serial: string | null; evotorAccount: "new" | "exists"; createdAt: string; state: LinkState };

export async function createPoint(p: { phone: string; ownerName?: string | undefined; name: string; address?: string | undefined; serial?: string | undefined; evotorAccount: "new" | "exists" }, by: string) {
  const c = await saveClient({ phone: p.phone, source: "engineer" });
  if (!c.ok) return null;
  if (usesLocalDb()) {
    try {
      const sql = await local();
      const rows = await sql<{ id: string }[]>`INSERT INTO mk_points (client_phone, owner_name, name, address, serial, evotor_account, created_by_phone)
        VALUES (${p.phone}, ${p.ownerName ?? null}, ${p.name}, ${p.address ?? null}, ${p.serial ?? null}, ${p.evotorAccount}, ${by}) RETURNING id`;
      return rows[0]?.id ?? null;
    } catch (e) { console.error("mk_points local", (e as Error).message); return null; }
  }
  const { data, error } = await supabaseAdmin.from("mk_points").insert({
    client_phone: p.phone, owner_name: p.ownerName ?? null, name: p.name, address: p.address ?? null,
    serial: p.serial ?? null, evotor_account: p.evotorAccount, created_by_phone: by,
  }).select("id").single();
  if (error) { console.error("mk_points", error.message); return null; }
  return data.id as string;
}

export async function pointState(phone: string): Promise<LinkState> {
  if (usesLocalDb()) {
    const sql = await local();
    const rows = await sql<{ status: string | null; evotor_user_id: string | null }[]>`SELECT status, evotor_user_id FROM mk_subscriptions WHERE client_phone = ${phone}`;
    return linkState(rows[0] ?? null);
  }
  const { data } = await supabaseAdmin.from("mk_subscriptions").select("status, evotor_user_id").eq("client_phone", phone).maybeSingle();
  return linkState(data);
}

export async function listPoints(by: string, all: boolean): Promise<PointRow[]> {
  if (usesLocalDb()) {
    try {
      const sql = await local();
      const rows = await sql<{ id: string; client_phone: string; owner_name: string | null; name: string; address: string | null; serial: string | null; evotor_account: string; created_at: Date; status: string | null; evotor_user_id: string | null }[]>`
        SELECT p.id, p.client_phone, p.owner_name, p.name, p.address, p.serial, p.evotor_account, p.created_at, s.status, s.evotor_user_id
        FROM mk_points p LEFT JOIN mk_subscriptions s ON s.client_phone = p.client_phone
        WHERE ${all} OR p.created_by_phone = ${by} ORDER BY p.created_at DESC LIMIT 30`;
      return rows.map((r) => ({
        id: r.id, clientPhone: r.client_phone, ownerName: r.owner_name, name: r.name, address: r.address, serial: r.serial,
        evotorAccount: r.evotor_account === "exists" ? "exists" : "new", createdAt: new Date(r.created_at).toISOString(),
        state: linkState(r.status === null && r.evotor_user_id === null ? null : { status: r.status, evotor_user_id: r.evotor_user_id }),
      }));
    } catch (e) { console.error("mk_points list local", (e as Error).message); return []; }
  }
  let q = supabaseAdmin.from("mk_points").select("id, client_phone, owner_name, name, address, serial, evotor_account, created_at").order("created_at", { ascending: false }).limit(30);
  if (!all) q = q.eq("created_by_phone", by);
  const { data, error } = await q;
  if (error) { console.error("mk_points list", error.message); return []; }
  const phones = [...new Set((data ?? []).map((r) => r.client_phone))];
  const { data: subs } = phones.length
    ? await supabaseAdmin.from("mk_subscriptions").select("client_phone, status, evotor_user_id").in("client_phone", phones)
    : { data: [] as { client_phone: string; status: string | null; evotor_user_id: string | null }[] };
  const byPhone = new Map((subs ?? []).map((s) => [s.client_phone, s]));
  return (data ?? []).map((r) => ({
    id: r.id, clientPhone: r.client_phone, ownerName: r.owner_name, name: r.name, address: r.address, serial: r.serial,
    evotorAccount: r.evotor_account === "exists" ? "exists" : "new", createdAt: r.created_at, state: linkState(byPhone.get(r.client_phone) ?? null),
  }));
}
