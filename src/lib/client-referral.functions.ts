import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readSession } from "./session.server";

export const clientInvitation = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await readSession();
  if (!s || (s.role !== "engineer" && s.role !== "owner" && s.role !== "partner")) return { ok: false as const, error: "Войдите в свой кабинет, чтобы получить ссылку." };
  try {
    const { makeClientInvitation } = await import("./client-referral.server");
    return { ok: true as const, ...await makeClientInvitation(s.phone, s.role) };
  } catch { return { ok: false as const, error: "Не удалось подготовить персональную ссылку. Проверьте вход в кабинет и попробуйте ещё раз." }; }
});
