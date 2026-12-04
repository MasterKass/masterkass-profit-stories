import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { saveClient } from "./clients.server";
import { linkState, type LinkState } from "./points";

export type PointRow = { id: string; clientPhone: string; ownerName: string | null; name: string; address: string | null; serial: string | null; evotorAccount: "new" | "exists"; createdAt: string; state: LinkState };

export async function createPoint(p: { phone: string; ownerName?: string | undefined; name: string; address?: string | undefined; serial?: string | undefined; evotorAccount: "new" | "exists" }, by: string) {
  const c = await saveClient({ phone: p.phone, source: "engineer" });
  if (!c.ok) return null;
  const { data, error } = await supabaseAdmin.from("mk_points").insert({
    client_phone: p.phone, owner_name: p.ownerName ?? null, name: p.name, address: p.address ?? null,
    serial: p.serial ?? null, evotor_account: p.evotorAccount, created_by_phone: by,
  }).select("id").single();
  if (error) { console.error("mk_points", error.message); return null; }
  return data.id as string;
}

export async function pointState(phone: string): Promise<LinkState> {
  const { data } = await supabaseAdmin.from("mk_subscriptions").select("status, evotor_user_id").eq("client_phone", phone).maybeSingle();
  return linkState(data);
}

export async function listPoints(by: string, all: boolean): Promise<PointRow[]> {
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
