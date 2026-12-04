import { createServerFn } from "@tanstack/react-start";
import { isValidPhone, normPhone } from "./onboarding";
import { linkInstallToPhone } from "./evotor-accounts.server";

// Вариант А: клиент нажал «Проверить подключение» — привязываем свежую установку Эвотора к его телефону.
export const linkEvotorInstall = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const x = d as { phone?: unknown; dealId?: unknown } | null;
    const phone = String(x?.phone ?? "");
    if (!isValidPhone(phone)) throw new Error("Неверный телефон");
    return { phone: normPhone(phone), dealId: Number(x?.dealId) || 0 };
  })
  .handler(async ({ data }) => {
    const r = await linkInstallToPhone(data.phone, data.dealId);
    if (r.ok) return { ok: true as const };
    return { ok: false as const, error: r.reason === "error" ? "Не удалось проверить, попробуйте ещё раз" : "Сигнал от Эвотора ещё не пришёл. Подождите минуту и проверьте снова" };
  });
