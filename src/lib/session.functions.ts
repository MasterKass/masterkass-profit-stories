import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { getDisplayName, getLoginRole } from "./employees.server";
import { demoAllowed, endOtherSessions, endSession, readSessionWithToken } from "./session.server";

/** Кто вошёл на этом устройстве. Роль перепроверяется по номеру на сервере. В предпросмотре отдаёт и свежий ключ сессии. */
export const getMySession = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const found = await readSessionWithToken();
  if (!found) return null;
  const s = found.claims;
  const role = await getLoginRole(s.phone);
  if (!role) { await endSession(); return null; }
  return demoAllowed() ? { phone: s.phone, role, previewSession: found.token } : { phone: s.phone, role };
});

/** Имя вошедшего для шапки кабинета: «Хозяину» — из списка владельцев, мастеру — из карточки сотрудника. */
export const getMyName = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const found = await readSessionWithToken();
  if (!found) return null;
  return getDisplayName(found.claims.phone);
});

export const logoutSession = createServerFn({ method: "POST" }).handler(async () => {
  await endSession();
  return { ok: true };
});

export const logoutOtherDevices = createServerFn({ method: "POST" }).handler(async () => {
  return { ok: true, closed: await endOtherSessions() };
});
