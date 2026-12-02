import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { trialCounts, trialWindow } from "./clients";

export async function saveClient(d: { phone: string; email?: string | undefined; tariff?: string | undefined; source?: string | undefined }) {
  const now = new Date().toISOString();
  const c = await supabaseAdmin.from("mk_clients").upsert(
    { phone: d.phone, ...(d.email ? { email: d.email } : {}), ...(d.source ? { source: d.source } : {}), updated_at: now },
    { onConflict: "phone" },
  );
  if (c.error) { console.error("mk_clients", c.error.message); return { ok: false as const }; }
  const { data: sub } = await supabaseAdmin.from("mk_subscriptions").select("status").eq("client_phone", d.phone).maybeSingle();
  if (!sub) {
    const r = await supabaseAdmin.from("mk_subscriptions").insert({ client_phone: d.phone, tariff: d.tariff ?? "cyan" });
    if (r.error) { console.error("mk_subscriptions", r.error.message); return { ok: false as const }; }
  } else if (d.tariff) {
    await supabaseAdmin.from("mk_subscriptions").update({ tariff: d.tariff, updated_at: now }).eq("client_phone", d.phone);
  }
  return { ok: true as const };
}

/** Касса связалась с телефоном: запускаем 30 дней один раз (повторная проверка период не продлевает). */
export async function startTrial(phone: string, evotorUserId: string) {
  const now = new Date();
  await supabaseAdmin.from("mk_clients").upsert({ phone, updated_at: now.toISOString() }, { onConflict: "phone" });
  const { data: sub } = await supabaseAdmin.from("mk_subscriptions").select("status").eq("client_phone", phone).maybeSingle();
  if (!sub) {
    await supabaseAdmin.from("mk_subscriptions").insert({ client_phone: phone, status: "trial", evotor_user_id: evotorUserId, ...trialWindow(now) });
  } else if (sub.status === "pending") {
    await supabaseAdmin.from("mk_subscriptions")
      .update({ status: "trial", evotor_user_id: evotorUserId, updated_at: now.toISOString(), ...trialWindow(now) })
      .eq("client_phone", phone).eq("status", "pending");
  }
}

export async function loadTrialCounts() {
  const { data, error } = await supabaseAdmin.from("mk_subscriptions").select("tariff, status, trial_ends_at").eq("status", "trial");
  if (error) { console.error("trial counts", error.message); return { ok: false as const, counts: { cyan: 0, lime: 0, amber: 0 } }; }
  return { ok: true as const, counts: trialCounts(data ?? [], new Date()) };
}
