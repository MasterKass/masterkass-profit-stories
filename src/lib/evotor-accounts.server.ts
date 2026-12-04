// Подключения Эвотора (установка приложения) и кассы клиента.
// На Selectel (DATABASE_URL) — локальная PostgreSQL, в предпросмотре — Lovable Cloud.
import { pickInstall, LINK_WINDOW_MIN, type InstallRow } from "./onboarding";
import { local, usesLocalDb } from "./staff-db.server";

const cloud = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export type AccountEvent = { userId: string; type?: string; token?: string };

export async function saveAccountEvent(e: AccountEvent): Promise<boolean> {
  const installed = e.type === "ApplicationInstalled" ? true : e.type === "ApplicationUninstalled" ? false : null;
  const token = installed === false ? null : e.token ?? undefined;
  try {
    if (usesLocalDb()) {
      const sql = await local();
      await sql`INSERT INTO mk_evotor_accounts (evotor_user_id, installed, installed_at, api_token)
        VALUES (${e.userId}, ${installed ?? false}, ${installed ? new Date() : null}, ${token ?? null})
        ON CONFLICT (evotor_user_id) DO UPDATE SET
          installed = COALESCE(${installed}, mk_evotor_accounts.installed),
          installed_at = CASE WHEN ${installed} IS TRUE THEN now() ELSE mk_evotor_accounts.installed_at END,
          removed_at = CASE WHEN ${installed} IS FALSE THEN now() WHEN ${installed} IS TRUE THEN NULL ELSE mk_evotor_accounts.removed_at END,
          api_token = CASE WHEN ${installed} IS FALSE THEN NULL WHEN ${token ?? null}::text IS NOT NULL THEN ${token ?? null} ELSE mk_evotor_accounts.api_token END,
          updated_at = now()`;
      return true;
    }
    const now = new Date().toISOString();
    const row: Record<string, unknown> = { evotor_user_id: e.userId, updated_at: now };
    if (token !== undefined) row["api_token"] = token;
    if (installed === true) Object.assign(row, { installed: true, installed_at: now, removed_at: null });
    if (installed === false) Object.assign(row, { installed: false, removed_at: now });
    const { error } = await (await cloud()).from("mk_evotor_accounts").upsert(row as never, { onConflict: "evotor_user_id" });
    if (error) { console.error("mk_evotor_accounts", error.message); return false; }
    return true;
  } catch (err) { console.error("mk_evotor_accounts", (err as Error).message); return false; }
}

export type DeviceRow = { device_id: string; evotor_user_id: string | null; name: string | null; store_id: string | null; serial_number: string | null; model: string | null; raw: unknown };

export async function saveDevices(rows: DeviceRow[]): Promise<boolean> {
  try {
    if (usesLocalDb()) {
      const sql = await local();
      for (const r of rows) {
        await sql`INSERT INTO mk_devices (device_id, evotor_user_id, name, store_id, serial_number, model, raw)
          VALUES (${r.device_id}, ${r.evotor_user_id}, ${r.name}, ${r.store_id}, ${r.serial_number}, ${r.model}, ${sql.json(r.raw as never)})
          ON CONFLICT (device_id) DO UPDATE SET evotor_user_id = COALESCE(EXCLUDED.evotor_user_id, mk_devices.evotor_user_id),
            name = EXCLUDED.name, store_id = EXCLUDED.store_id, serial_number = EXCLUDED.serial_number, model = EXCLUDED.model,
            raw = EXCLUDED.raw, updated_at = now()`;
      }
      return true;
    }
    const now = new Date().toISOString();
    const { error } = await (await cloud()).from("mk_devices").upsert(rows.map((r) => ({ ...r, updated_at: now })) as never, { onConflict: "device_id" });
    if (error) { console.error("mk_devices", error.message); return false; }
    return true;
  } catch (err) { console.error("mk_devices", (err as Error).message); return false; }
}

export type LinkResult = { ok: true; evotorUserId: string } | { ok: false; reason: "none" | "error" };

/** Привязать свежую установку приложения к телефону клиента и запустить период (один раз). */
export async function linkInstallToPhone(phone: string, dealId = 0): Promise<LinkResult> {
  const since = new Date(Date.now() - LINK_WINDOW_MIN * 60000);
  try {
    let rows: InstallRow[];
    if (usesLocalDb()) {
      const sql = await local();
      const r = await sql<{ evotor_user_id: string; installed: boolean; installed_at: Date | null; phone: string | null }[]>`
        SELECT evotor_user_id, installed, installed_at, phone FROM mk_evotor_accounts
        WHERE phone = ${phone} OR (phone IS NULL AND installed_at >= ${since}) LIMIT 50`;
      rows = r.map((x) => ({ ...x, installed_at: x.installed_at ? new Date(x.installed_at).toISOString() : null }));
    } else {
      const { data, error } = await (await cloud()).from("mk_evotor_accounts")
        .select("evotor_user_id, installed, installed_at, phone")
        .or(`phone.eq.${phone},and(phone.is.null,installed_at.gte.${since.toISOString()})`).limit(50);
      if (error) { console.error("link lookup", error.message); return { ok: false, reason: "error" }; }
      rows = data ?? [];
    }
    const hit = pickInstall(rows, phone, new Date());
    if (!hit) return { ok: false, reason: "none" };
    if (hit.phone !== phone) {
      // Условная запись: если установку уже забрал другой клиент, не перехватываем её.
      let claimed = false;
      if (usesLocalDb()) {
        const sql = await local();
        const u = await sql`UPDATE mk_evotor_accounts SET phone = ${phone}, deal_id = ${dealId || null}, linked_at = now()
          WHERE evotor_user_id = ${hit.evotor_user_id} AND phone IS NULL RETURNING evotor_user_id`;
        claimed = u.length > 0;
      } else {
        const { data, error } = await (await cloud()).from("mk_evotor_accounts")
          .update({ phone, deal_id: dealId || null, linked_at: new Date().toISOString() })
          .eq("evotor_user_id", hit.evotor_user_id).is("phone", null).select("evotor_user_id");
        if (error) { console.error("link update", error.message); return { ok: false, reason: "error" }; }
        claimed = (data?.length ?? 0) > 0;
      }
      if (!claimed) return { ok: false, reason: "none" };
    }
    const { startTrial } = await import("./clients.server");
    await startTrial(phone, hit.evotor_user_id);
    return { ok: true, evotorUserId: hit.evotor_user_id };
  } catch (err) { console.error("link install", (err as Error).message); return { ok: false, reason: "error" }; }
}

export type PointDevice = { name: string | null; model: string | null; serial: string | null; updatedAt: string };

/** Кассы, которые Эвотор прислал по подключению этого клиента. */
export async function devicesForPhones(phones: string[]): Promise<Record<string, PointDevice[]>> {
  const out: Record<string, PointDevice[]> = {};
  if (!phones.length) return out;
  try {
    let rows: { phone: string; name: string | null; model: string | null; serial_number: string | null; updated_at: string }[];
    if (usesLocalDb()) {
      const sql = await local();
      const r = await sql<{ phone: string; name: string | null; model: string | null; serial_number: string | null; updated_at: Date }[]>`
        SELECT a.phone, d.name, d.model, d.serial_number, d.updated_at FROM mk_devices d
        JOIN mk_evotor_accounts a ON a.evotor_user_id = d.evotor_user_id WHERE a.phone IN ${sql(phones)} LIMIT 200`;
      rows = r.map((x) => ({ ...x, updated_at: new Date(x.updated_at).toISOString() }));
    } else {
      const db = await cloud();
      const { data: acc } = await db.from("mk_evotor_accounts").select("evotor_user_id, phone").in("phone", phones);
      const ids = (acc ?? []).map((a) => a.evotor_user_id);
      if (!ids.length) return out;
      const { data: dev } = await db.from("mk_devices").select("evotor_user_id, name, model, serial_number, updated_at").in("evotor_user_id", ids).limit(200);
      const byId = new Map((acc ?? []).map((a) => [a.evotor_user_id, a.phone as string]));
      rows = (dev ?? []).map((d) => ({ phone: byId.get(d.evotor_user_id ?? "") ?? "", name: d.name, model: d.model, serial_number: d.serial_number, updated_at: d.updated_at }));
    }
    for (const r of rows) (out[r.phone] ??= []).push({ name: r.name, model: r.model, serial: r.serial_number, updatedAt: r.updated_at });
  } catch (err) { console.error("devices for phones", (err as Error).message); }
  return out;
}
