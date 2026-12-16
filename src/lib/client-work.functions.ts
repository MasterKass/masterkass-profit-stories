import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readSession } from "./session.server";
import { canOpenClientCabinet } from "./client-work";

export const myClientWork = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const s = await readSession();
  if (!s || !canOpenClientCabinet(s.role)) return { ok: false as const, error: "Войдите в кабинет клиента, чтобы посмотреть свои работы." };
  const { getLoginRole } = await import("./employees.server");
  if (!canOpenClientCabinet((await getLoginRole(s.phone)) ?? "")) return { ok: false as const, error: "Войдите в кабинет клиента, чтобы посмотреть свои работы." };
  const { listClientWork } = await import("./task-board.server");
  try {
    const works = await listClientWork(s.phone);
    return works ? { ok: true as const, works } : { ok: false as const, error: "История работ доступна на мастеркасс.рф." };
  } catch {
    return { ok: false as const, error: "Не удалось загрузить историю работ. Попробуйте ещё раз." };
  }
});