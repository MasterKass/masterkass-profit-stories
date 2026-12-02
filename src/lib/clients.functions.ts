import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isValidPhone, normPhone } from "./onboarding";

const saveSchema = z.object({
  phone: z.string().refine(isValidPhone, "Неверный телефон"),
  email: z.string().max(200).optional(),
  tariff: z.enum(["cyan", "lime", "amber"]).optional(),
  source: z.string().max(80).optional(),
});

/** Онбординг: сохраняем клиента и выбранный тариф у нас в базе (без Битрикс24). */
export const saveOnboardingClient = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => saveSchema.parse(d))
  .handler(async ({ data }) => {
    const { saveClient } = await import("./clients.server");
    return saveClient({ ...data, phone: normPhone(data.phone) });
  });

/** Счётчик «На бесплатном периоде» для «Хозяина» — только с сессией роли owner. */
export const getOwnerTrialCounts = createServerFn({ method: "POST" }).handler(async () => {
  const { readSession } = await import("./session.server");
  const s = await readSession();
  if (s?.role !== "owner") throw new Error("Нет доступа");
  const { loadTrialCounts } = await import("./clients.server");
  return loadTrialCounts();
});
