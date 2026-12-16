import { local, usesLocalDb } from "./staff-db.server";
import { contactPhoneKey } from "./task-board";
import { loadMyPoint } from "./my-point.server";
import { linkState } from "./points";
import { devicesForPhones } from "./evotor-accounts.server";

const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

/** Presence grants only client access, never a staff role; phone ownership is confirmed by the existing login. */
export async function isKnownClient(phone: string): Promise<boolean> {
  const key = contactPhoneKey(phone);
  if (!key) return false;
  if (usesLocalDb()) {
    const sql = await local();
    const [row] = await sql<{ known: boolean }[]>`SELECT (
      EXISTS (SELECT 1 FROM mk_client_cards WHERE phone = ${key}) OR
      EXISTS (SELECT 1 FROM mk_clients WHERE phone = ${key}) OR
      EXISTS (SELECT 1 FROM mk_points WHERE client_phone = ${key}) OR
      EXISTS (SELECT 1 FROM mk_tasks WHERE regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') = ${key}) OR
      EXISTS (SELECT 1 FROM mk_crm_contacts WHERE phone = ${key})
    ) AS known`;
    return row?.known === true;
  }
  const db = await cloud();
  const results = await Promise.all([
    db.from("mk_client_cards").select("id").eq("phone", key).limit(1),
    db.from("mk_clients").select("phone").eq("phone", key).limit(1),
    db.from("mk_points").select("id").eq("client_phone", key).limit(1),
    db.from("mk_tasks").select("id").in("phone", [key, `+${key}`]).limit(1),
  ]);
  if (results.some((r) => r.error)) throw new Error("Client lookup failed");
  return results.some((r) => (r.data?.length ?? 0) > 0);
}

/** Narrow own-profile DTO: no staff notes, referral details or internal files. */
export async function loadClientCabinet(phone: string) {
  const key = contactPhoneKey(phone);
  if (!key) throw new Error("Invalid session phone");
  let profile: { company_name: string; contact_name: string; address: string | null; email: string | null; inn: string | null } | undefined;
  let sub: { tariff: string; status: string; evotor_user_id: string | null; trial_ends_at: string | Date | null } | undefined;
  if (usesLocalDb()) {
    const sql = await local();
    [profile] = await sql<NonNullable<typeof profile>[]>`SELECT company_name, contact_name, address, email, inn FROM mk_client_cards WHERE phone = ${key} ORDER BY id LIMIT 1`;
    [sub] = await sql<NonNullable<typeof sub>[]>`SELECT tariff, status, evotor_user_id, trial_ends_at FROM mk_subscriptions WHERE client_phone = ${key}`;
  } else {
    const db = await cloud();
    const [card, subscription] = await Promise.all([
      db.from("mk_client_cards").select("company_name, contact_name, address, email, inn").eq("phone", key).order("id").limit(1),
      db.from("mk_subscriptions").select("tariff, status, evotor_user_id, trial_ends_at").eq("client_phone", key).limit(1),
    ]);
    if (card.error || subscription.error) throw new Error("Client cabinet unavailable");
    profile = card.data?.[0]; sub = subscription.data?.[0];
  }
  let point = await loadMyPoint(key);
  // New clients are not required to have a legacy manually created point.
  if (!point && sub) point = {
    name: profile?.company_name || profile?.contact_name || "Мой сервис",
    address: profile?.address ?? null, ownerName: profile?.contact_name ?? null,
    state: linkState(sub), tariff: sub.tariff,
    trialEndsAt: sub.trial_ends_at ? new Date(sub.trial_ends_at).toISOString() : null,
    devices: (await devicesForPhones([key]))[key] ?? [],
  };
  return { phone: `+${key}`, name: profile?.contact_name || point?.ownerName || "",
    company: profile?.company_name || point?.name || "", email: profile?.email ?? "",
    inn: profile?.inn ?? null, address: profile?.address ?? point?.address ?? null,
    tariff: sub?.tariff ?? null, subscriptionStatus: sub?.status ?? null, point };
}
