import { createServerFn } from "@tanstack/react-start";
import { requestSchema } from "./request";
import { z } from "zod";
import { TRIAL_STAGES } from "./onboarding";

const inputSchema = requestSchema.extend({
  company: z.string().max(200).optional(),
  tariff: z.string().max(40).optional(),
  source: z.string().max(80).optional(),
  ref: z.string().max(80).optional(),
});

/** Первый шаг подключения: заявка во внутреннюю очередь сервиса. */
export const submitServiceRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    if (data.company && data.company.trim()) return { ok: true as const, dealId: 0 };
    const { addTask } = await import("./tasks.server");
    const stage = data.tariff ? TRIAL_STAGES.tariff : TRIAL_STAGES.contacts;
    const r = await addTask({
      kind: "lead",
      title: `Подключение с сайта: ${stage}${data.tariff ? ` · тариф ${data.tariff}` : ""}`,
      description: [
        `Этап: ${stage}`,
        data.tariff ? `Тариф: ${data.tariff}` : "Тариф ещё не выбран",
        data.ref ? `Партнёр: ${data.ref}` : "",
      ].filter(Boolean).join("\n"),
      source: data.source ?? "Сайт",
      phone: data.phone,
      email: data.email,
    });
    if (!r.ok) return { ok: false as const, error: r.error };
    return { ok: true as const, dealId: Number(r.id) || 0 };
  });

/** Этапы подключения теперь хранятся в подписке клиента; вызов оставлен для совместимости. */
export const updateTrialDeal = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({
      dealId: z.number().int().positive(),
      stage: z.enum(["tariff", "cash", "started"]),
      tariff: z.string().max(40).optional(),
    }).parse(data),
  )
  .handler(async () => ({ ok: true }));
