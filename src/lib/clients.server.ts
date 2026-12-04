import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { trialCounts, trialWindow } from "./clients";
import { local, usesLocalDb } from "./staff-db.server";

/** На мастеркасс.рф (DATABASE_URL) клиенты и подписки хранятся в PostgreSQL Selectel, иначе — в Lovable Cloud. */
export async function saveClient(d: { phone: string; email?: string | undefined; tariff?: string | undefined; source?: string | undefined }) {
  if (usesLocalDb()) {
    try {
      const sql = await local();
      await sql`INSERT INTO mk_clients (phone, email, source) VALUES (${d.phone}, ${d.email ?? null}, ${d.source ?? null})
        ON CONFLICT (phone) DO UPDATE SET email = COALESCE(EXCLUDED.email, mk_clients.email),
          source = COALESCE(EXCLUDED.source, mk_clients.source), updated_at = now()`;
      await sql`INSERT INTO mk_subscriptions (client_phone, tariff) VALUES (${d.phone}, ${d.tariff ?? "cyan"})
        ON CONFLICT (client_phone) DO ${d.tariff ? sql`UPDATE SET tariff = EXCLUDED.tariff, updated_at = now()` : sql`NOTHING`}`;
      return { ok: true as const };
    } catch (e) { console.error("mk_clients local", (e as Error).message); return { ok: false as const }; }
  }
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
  const w = trialWindow(now);
  if (usesLocalDb()) {
    const sql = await local();
    await sql`INSERT INTO mk_clients (phone) VALUES (${phone}) ON CONFLICT (phone) DO UPDATE SET updated_at = now()`;
    await sql`INSERT INTO mk_subscriptions (client_phone, status, evotor_user_id, trial_started_at, trial_ends_at)
      VALUES (${phone}, 'trial', ${evotorUserId}, ${w.trial_started_at}, ${w.trial_ends_at})
      ON CONFLICT (client_phone) DO UPDATE SET status = 'trial', evotor_user_id = EXCLUDED.evotor_user_id,
        trial_started_at = EXCLUDED.trial_started_at, trial_ends_at = EXCLUDED.trial_ends_at, updated_at = now()
      WHERE mk_subscriptions.status = 'pending'`;
    return;
  }
  await supabaseAdmin.from("mk_clients").upsert({ phone, updated_at: now.toISOString() }, { onConflict: "phone" });
  const { data: sub } = await supabaseAdmin.from("mk_subscriptions").select("status").eq("client_phone", phone).maybeSingle();
  if (!sub) {
    await supabaseAdmin.from("mk_subscriptions").insert({ client_phone: phone, status: "trial", evotor_user_id: evotorUserId, ...w });
  } else if (sub.status === "pending") {
    await supabaseAdmin.from("mk_subscriptions")
      .update({ status: "trial", evotor_user_id: evotorUserId, updated_at: now.toISOString(), ...w })
      .eq("client_phone", phone).eq("status", "pending");
  }
}

export async function loadTrialCounts() {
  if (usesLocalDb()) {
    try {
      const sql = await local();
      const rows = await sql<{ tariff: string; status: string; trial_ends_at: Date | null }[]>`
        SELECT tariff, status, trial_ends_at FROM mk_subscriptions WHERE status = 'trial'`;
      const data = rows.map((r) => ({ ...r, trial_ends_at: r.trial_ends_at ? new Date(r.trial_ends_at).toISOString() : null }));
      return { ok: true as const, counts: trialCounts(data, new Date()) };
    } catch (e) { console.error("trial counts local", (e as Error).message); return { ok: false as const, counts: { cyan: 0, lime: 0, amber: 0 } }; }
  }
  const { data, error } = await supabaseAdmin.from("mk_subscriptions").select("tariff, status, trial_ends_at").eq("status", "trial");
  if (error) { console.error("trial counts", error.message); return { ok: false as const, counts: { cyan: 0, lime: 0, amber: 0 } }; }
  return { ok: true as const, counts: trialCounts(data ?? [], new Date()) };
}
