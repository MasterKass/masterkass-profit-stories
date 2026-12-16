import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { readSession, demoAllowed } from "./session.server";
import { isClientRole } from "./client-work";
import { clientSupportSchema } from "./client-cabinet";
import { supportSchema } from "./support";

const clientSession = async () => {
  const s = await readSession();
  if (!s || !isClientRole(s.role)) return null;
  const { getLoginRole } = await import("./employees.server");
  return isClientRole((await getLoginRole(s.phone)) ?? "") ? s : null;
};

export const getClientCabinet = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const raw = await readSession();
  // Keep the existing director demonstration explicitly confined to preview demo accounts / owners.
  if (raw && demoAllowed() && raw.role === "owner") {
    const { loadClientCabinet } = await import("./client-cabinet.server");
    try { return { ok: true as const, client: await loadClientCabinet(raw.phone), demo: raw.role === "owner" }; }
    catch { return { ok: false as const, error: "Не удалось загрузить кабинет. Попробуйте ещё раз." }; }
  }
  const s = await clientSession();
  if (!s) return { ok: false as const, login: true as const, error: "Войдите по телефону, указанному в обращении." };
  try {
    const { loadClientCabinet } = await import("./client-cabinet.server");
    return { ok: true as const, client: await loadClientCabinet(s.phone), demo: false };
  } catch { return { ok: false as const, error: "Не удалось загрузить кабинет. Попробуйте ещё раз." }; }
});

export const submitClientSupport = createServerFn({ method: "POST" })
  .inputValidator((input) => clientSupportSchema.parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await clientSession();
    if (!s) return { ok: false as const, error: "Войдите в кабинет клиента, чтобы отправить обращение." };
    try {
      const { loadClientCabinet } = await import("./client-cabinet.server");
      const client = await loadClientCabinet(s.phone);
      const request = supportSchema.parse({ ...data, phone: s.phone, name: client.name });
      const { saveSupport } = await import("./support.server");
      return { ok: true as const, id: await saveSupport(request) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error && e.message.includes("support_rate_limit")
        ? "Вы уже отправили несколько обращений. Попробуйте через час."
        : "Не удалось сохранить обращение. Попробуйте ещё раз." };
    }
  });
