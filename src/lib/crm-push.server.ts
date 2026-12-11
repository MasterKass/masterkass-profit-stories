import { buildPushPayload } from "@block65/webcrypto-web-push";
import { local, usesLocalDb } from "./staff-db.server";
import { listBoard, listMasters } from "./task-board.server";
import { getLoginRole } from "./employees.server";
import { canonPhone } from "./task-board";
import { taskNotices } from "./task-notifications";
import { pushSubscriptionSchema, taskPushUrl } from "./crm-push";

export function pushConfig() {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  const subject = process.env["VAPID_SUBJECT"];
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}
export async function savePush(phone: string, subscription: ReturnType<typeof pushSubscriptionSchema.parse>) {
  const sql = await local();
  await sql`INSERT INTO mk_push_subscriptions (endpoint, phone, subscription) VALUES (${subscription.endpoint}, ${canonPhone(phone)}, ${sql.json(subscription)})
    ON CONFLICT(endpoint) DO UPDATE SET phone = EXCLUDED.phone, subscription = EXCLUDED.subscription, created_at = CASE WHEN mk_push_subscriptions.phone = EXCLUDED.phone THEN mk_push_subscriptions.created_at ELSE now() END`;
}
export async function removePush(phone: string, endpoint: string) {
  const sql = await local();
  await sql`DELETE FROM mk_push_subscriptions WHERE endpoint = ${endpoint} AND phone = ${canonPhone(phone)}`;
}
export async function hasPush(phone: string, endpoint: string) {
  if (!usesLocalDb()) return false;
  const sql = await local();
  const rows = await sql`SELECT endpoint FROM mk_push_subscriptions WHERE endpoint = ${endpoint} AND phone = ${canonPhone(phone)}`;
  return rows.length > 0;
}

/** Time-based external delivery is invoked independently of open browser tabs. */
export async function deliverTaskPush() {
  const config = pushConfig();
  if (!config || !usesLocalDb()) return { ok: false, reason: "not_configured" };
  const sql = await local();
  const subscriptions = await sql<{ endpoint: string; phone: string; subscription: unknown; created_at: string }[]>`SELECT * FROM mk_push_subscriptions ORDER BY created_at LIMIT 500`;
  const masters = await listMasters();
  let sent = 0, failed = 0;
  const started = Date.now();
  for (const phone of [...new Set(subscriptions.map((s) => s.phone))]) {
    const role = await getLoginRole(phone);
    if (!masters.some((m) => m.phone === phone) || (role !== "owner" && role !== "engineer")) continue;
    const tasks = await listBoard(phone, false);
    if (!tasks?.length) continue;
    // A reassignment is a new event even when the task itself is old.
    const assignments = await sql<{ task_id: string; at: string }[]>`SELECT DISTINCT ON (task_id) task_id::text, at FROM mk_task_events WHERE task_id IN ${sql(tasks.map((t) => t.id))} AND (text LIKE 'Ответственный:%' OR text LIKE '%Передано мастеру:%') ORDER BY task_id, at DESC`;
    const dates = new Map(assignments.map((a) => [a.task_id, new Date(a.at).toISOString()]));
    const notices = taskNotices(tasks.map((t) => ({ ...t, createdAt: dates.get(t.id) ?? t.createdAt })), phone, false);
    for (const subscription of subscriptions.filter((s) => s.phone === phone)) {
      const parsed = pushSubscriptionSchema.safeParse(subscription.subscription);
      if (!parsed.success) { failed++; continue; }
      for (const notice of notices) {
        if (Date.now() - started > 35_000) return { ok: failed === 0, sent, failed };
        if (notice.kind === "assigned" && Date.parse(notice.at) < new Date(subscription.created_at).getTime()) continue;
        const claimed = await sql`INSERT INTO mk_push_deliveries (endpoint, notice_key) VALUES (${subscription.endpoint}, ${notice.id})
          ON CONFLICT(endpoint, notice_key) DO UPDATE SET claimed_at = now() WHERE mk_push_deliveries.state = 'pending' AND mk_push_deliveries.claimed_at < now() - interval '5 minutes' RETURNING notice_key`;
        if (!claimed.length) continue;
        try {
          const payload = await buildPushPayload({ data: JSON.stringify({
            title: "Мастер Касс · CRM", body: notice.kind === "overdue" ? "Просрочен следующий шаг по вашей задаче" : "Вам назначена задача",
            url: taskPushUrl(notice.taskId), tag: notice.id,
          }), options: { ttl: 3600 } }, { ...parsed.data, expirationTime: parsed.data.expirationTime ?? null }, config);
          const response = await fetch(subscription.endpoint, { ...payload, redirect: "manual", signal: AbortSignal.timeout(10_000) });
          if (response.status === 404 || response.status === 410) {
            await removePush(phone, subscription.endpoint); break;
          }
          if (!response.ok) { failed++; continue; }
          await sql`UPDATE mk_push_deliveries SET state = 'sent', sent_at = now() WHERE endpoint = ${subscription.endpoint} AND notice_key = ${notice.id}`;
          sent++;
        } catch { failed++; }
      }
    }
  }
  return { ok: failed === 0, sent, failed };
}