import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { pushEndpointSchema, pushSubscriptionSchema } from "./crm-push";

export const getCrmPushState = createServerFn({ method: "POST" }).inputValidator((d) => pushEndpointSchema.parse(d)).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { readSession } = await import("./session.server");
  const session = await readSession();
  if (!session || (session.role !== "owner" && session.role !== "engineer")) return { active: false };
  const { hasPush } = await import("./crm-push.server");
  return { active: await hasPush(session.phone, data.endpoint) };
});

export const getPushConfig = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const { readSession } = await import("./session.server");
  const session = await readSession();
  if (!session || (session.role !== "owner" && session.role !== "engineer")) return { publicKey: null, error: "Войдите в кабинет мастера." };
  const { listMasters } = await import("./task-board.server");
  if (!(await listMasters()).some((m) => m.phone === session.phone)) return { publicKey: null, error: "Push доступны ответственным мастерам." };
  const { pushConfig } = await import("./crm-push.server");
  const config = pushConfig();
  return { publicKey: config?.publicKey ?? null, error: config ? null : "Push на телефоне ещё не настроены на сервере." };
});
export const subscribeCrmPush = createServerFn({ method: "POST" }).inputValidator((d) => pushSubscriptionSchema.parse(d)).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { readSession } = await import("./session.server");
  const session = await readSession();
  if (!session || (session.role !== "owner" && session.role !== "engineer")) return { ok: false, error: "Войдите в кабинет мастера." };
  const { listMasters } = await import("./task-board.server");
  if (!(await listMasters()).some((m) => m.phone === session.phone)) return { ok: false, error: "Push доступны ответственным мастерам." };
  const { savePush, pushConfig } = await import("./crm-push.server");
  const { usesLocalDb } = await import("./staff-db.server");
  if (!pushConfig() || !usesLocalDb()) return { ok: false, error: "Push на телефоне ещё не настроены на сервере." };
  await savePush(session.phone, data);
  return { ok: true, error: null };
});
export const unsubscribeCrmPush = createServerFn({ method: "POST" }).inputValidator((d) => pushEndpointSchema.parse(d)).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { readSession } = await import("./session.server");
  const session = await readSession();
  if (!session || (session.role !== "owner" && session.role !== "engineer")) return { ok: false };
  const { removePush } = await import("./crm-push.server");
  await removePush(session.phone, data.endpoint);
  return { ok: true };
});