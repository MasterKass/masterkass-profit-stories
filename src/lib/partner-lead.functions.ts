import { createServerFn } from "@tanstack/react-start";
import { partnerLeadSchema } from "./partner-lead";
import { z } from "zod";

const inputSchema = partnerLeadSchema.extend({ company: z.string().max(200).optional() });

/** Запрос описания партнёрской программы — во внутреннюю очередь сервиса. */
export const submitPartnerLead = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    // Ловушка для ботов: делаем вид, что всё прошло успешно.
    if (data.company && data.company.trim()) return { ok: true as const };
    const { addTask } = await import("./tasks.server");
    const r = await addTask({
      kind: "lead",
      title: `Партнёрка: описание программы (${data.name})`,
      description: "Просит прислать полное описание партнёрской программы на почту.",
      source: "Страница «Партнёрская программа»",
      name: data.name,
      email: data.email,
    });
    return r.ok ? { ok: true as const } : { ok: false as const, error: r.error };
  });
