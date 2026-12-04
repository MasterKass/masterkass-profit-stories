import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { installRequestSchema } from "./install-request";

const inputSchema = installRequestSchema.extend({ company: z.string().max(200).optional() });

/** Заявка на установку кассы со страницы каталога — во внутреннюю очередь сервиса. */
export const submitInstallRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    if (data.company && data.company.trim()) return { ok: true as const };
    const { addTask } = await import("./tasks.server");
    const r = await addTask({
      kind: "lead",
      title: `Установка кассы (${data.name})`,
      description: [
        "Заявка на установку кассы со страницы «Кассы и оборудование».",
        data.business && `Бизнес / точка: ${data.business}`,
        data.comment && `Комментарий: ${data.comment}`,
      ].filter(Boolean).join("\n"),
      source: "Страница «Кассы и оборудование»",
      name: data.name,
      phone: data.phone,
    });
    return r.ok ? { ok: true as const } : { ok: false as const, error: r.error };
  });
