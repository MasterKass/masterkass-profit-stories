// Точка клиента по телефону из сессии: название, адрес, период и кассы — только реальные записи.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { linkState, type LinkState } from "./points";
import { local, usesLocalDb } from "./staff-db.server";
import { devicesForPhones, type PointDevice } from "./evotor-accounts.server";

export type MyPoint = {
  name: string; address: string | null; ownerName: string | null; state: LinkState;
  tariff: string | null; trialEndsAt: string | null; devices: PointDevice[];
};

const iso = (v: Date | string | null) => (v ? new Date(v).toISOString() : null);

export async function loadMyPoint(phone: string): Promise<MyPoint | null> {
  let p: { name: string; address: string | null; owner_name: string | null } | undefined;
  let s: { status: string | null; evotor_user_id: string | null; tariff: string | null; trial_ends_at: Date | string | null } | null = null;
  if (usesLocalDb()) {
    const sql = await local();
    const pts = await sql<{ name: string; address: string | null; owner_name: string | null }[]>`
      SELECT name, address, owner_name FROM mk_points WHERE client_phone = ${phone} ORDER BY created_at DESC LIMIT 1`;
    p = pts[0];
    const subs = await sql<{ status: string | null; evotor_user_id: string | null; tariff: string | null; trial_ends_at: Date | null }[]>`
      SELECT status, evotor_user_id, tariff, trial_ends_at FROM mk_subscriptions WHERE client_phone = ${phone}`;
    s = subs[0] ?? null;
  } else {
    const { data } = await supabaseAdmin.from("mk_points").select("name, address, owner_name").eq("client_phone", phone).order("created_at", { ascending: false }).limit(1);
    p = data?.[0];
    const { data: sub } = await supabaseAdmin.from("mk_subscriptions").select("status, evotor_user_id, tariff, trial_ends_at").eq("client_phone", phone).maybeSingle();
    s = sub;
  }
  if (!p) return null;
  const devices = (await devicesForPhones([phone]))[phone] ?? [];
  return {
    name: p.name, address: p.address, ownerName: p.owner_name,
    state: linkState(s ? { status: s.status, evotor_user_id: s.evotor_user_id } : null),
    tariff: s?.tariff ?? null, trialEndsAt: iso(s?.trial_ends_at ?? null), devices,
  };
}
