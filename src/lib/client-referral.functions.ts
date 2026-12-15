import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readSession } from "./session.server";

export const clientInvitation = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await readSession();
  if (!s || (s.role !== "engineer" && s.role !== "owner")) return { ok: false as const, error: "Войдите в кабинет мастера." };
  try {
    const { makeClientInvitation } = await import("./client-referral.server");
    return { ok: true as const, ...await makeClientInvitation(s.phone) };
  } catch { return { ok: false as const, error: "Персональная ссылка доступна только действующему мастеру. Проверьте регистрацию мастера и настройку входа." }; }
});
