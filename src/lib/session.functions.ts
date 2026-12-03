import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { getLoginRole } from "./employees.server";
import { endOtherSessions, endSession, readSession } from "./session.server";

/** Кто вошёл на этом устройстве. Роль перепроверяется по номеру на сервере. */
export const getMySession = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await readSession();
  if (!s) return null;
  const role = await getLoginRole(s.phone);
  if (!role) { await endSession(); return null; }
  return { phone: s.phone, role };
});

export const logoutSession = createServerFn({ method: "POST" }).handler(async () => {
  await endSession();
  return { ok: true };
});

export const logoutOtherDevices = createServerFn({ method: "POST" }).handler(async () => {
  return { ok: true, closed: await endOtherSessions() };
});
