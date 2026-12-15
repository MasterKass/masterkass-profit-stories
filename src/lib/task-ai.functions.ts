import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import { readSession } from "./session.server";
import { PIPELINES } from "./task-board";
import { getTask, logEvent } from "./task-board.server";
import { MAX_AI_IMAGES, MAX_AI_TEXT, parseAiPlan, type AiPlan } from "./task-ai";

const staff = async () => {
  const s = await readSession();
  return s && (s.role === "engineer" || s.role === "owner") ? s : null;
};
const denied = { ok: false as const, error: "Помощник доступен только мастеру или «Хозяину»." };

const SYSTEM = `Ты — AI-помощник сервисного мастера по кассам Эвотор (CRM МастерКасс). Мастер голосом или текстом говорит, что сделал по клиенту и что дальше.
Найди среди переданных задач ту, о которой речь (по клиенту, телефону, адресу, сути). Если подходящей нет — taskId пустой, придумай короткое название новой задачи (title) и выбери воронку.
note — что сделано, коротко и по делу для истории задачи. stage — id этапа из воронки задачи, только если мастер явно сообщил о переходе, иначе пусто.
nextAction и nextAt — следующий шаг и его время в ISO 8601 с часовым поясом +03:00 (Москва); относительные даты считай от текущего времени. Если времени нет, но шаг есть — поставь ближайший рабочий день 10:00.
assigneePhone — только из списка мастеров, если ответственного назвали; иначе пусто. summary — одна фраза, что будет сделано. Ничего не выдумывай. Ответ строго JSON.`;

const SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["taskId", "title", "clientName", "phone", "pipeline", "stage", "note", "nextAction", "nextAt", "assigneePhone", "summary"],
  properties: {
    taskId: { type: "string" }, title: { type: "string" }, clientName: { type: "string" }, phone: { type: "string" },
    pipeline: { type: "string", enum: Object.keys(PIPELINES) }, stage: { type: "string" }, note: { type: "string" },
    nextAction: { type: "string" }, nextAt: { type: "string" }, assigneePhone: { type: "string" }, summary: { type: "string" },
  },
} as const;

const taskRef = z.object({ id: z.string().max(20), title: z.string().max(300), client: z.string().max(300), pipeline: z.enum(["service", "sales", "fn", "ervk", "fn_ofd", "marking", "store_prep", "connect"]), stage: z.string().max(40), next: z.string().max(400) });
const planInput = z.object({
  text: z.string().trim().max(MAX_AI_TEXT),
  images: z.array(z.string().regex(/^data:image\/(png|jpe?g|webp);base64,/).max(6_000_000)).max(MAX_AI_IMAGES),
  files: z.array(z.string().max(200)).max(10),
  tasks: z.array(taskRef).max(200),
  masters: z.array(z.object({ phone: z.string().max(20), name: z.string().max(120) })).max(50),
}).refine((d) => d.text.length > 0 || d.images.length > 0, "Скажите или напишите, что сделано.");

export const planFromSpeech = createServerFn({ method: "POST" })
  .inputValidator((d) => planInput.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; plan: AiPlan } | { ok: false; error: string }> => {
    setResponseHeader("Cache-Control", "no-store");
    if (!(await staff())) return denied;
    const pipes = Object.entries(PIPELINES).map(([id, p]) => `${id} «${p.label}»: ${p.stages.map((s) => `${s[0]}=${s[1]}`).join(", ")}`).join("\n");
    const list = data.tasks.map((t) => `#${t.id} [${t.pipeline}/${t.stage}] ${t.title} · ${t.client}${t.next ? ` · шаг: ${t.next}` : ""}`).join("\n") || "нет";
    const now = new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow", weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const prompt = `Сейчас (Москва): ${now}\n\nВоронки и этапы:\n${pipes}\n\nМастера: ${data.masters.map((m) => `${m.name} ${m.phone}`).join(", ")}\n\nОткрытые задачи:\n${list}\n\n${data.files.length ? `Мастер прикрепил файлы: ${data.files.join(", ")}\n\n` : ""}Сообщение мастера:\n${data.text || "(см. снимок)"}`;
    const content: Array<{ type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "auto" }> = [{ type: "input_text", text: prompt }];
    for (const img of data.images) content.push({ type: "input_image", image_url: img, detail: "auto" });
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: SYSTEM,
        input: [{ role: "user", content }],
        text: { format: { type: "json_schema", name: "task_plan", strict: true, schema: SCHEMA } },
      });
      let out = "";
      for (const item of res.output ?? []) if (item.type === "message") for (const c of item.content) if (c.type === "output_text") out += c.text;
      const plan = parseAiPlan(out, data.tasks, data.masters.map((m) => m.phone));
      return plan ? { ok: true, plan } : { ok: false, error: "Не понял, что изменить. Уточните клиента и что сделано." };
    } catch (e) {
      console.error("planFromSpeech", e);
      if (e instanceof GatewayError && e.httpStatus === 402) return { ok: false, error: "Закончились средства на AI. Пополните баланс." };
      if (e instanceof GatewayError && e.httpStatus === 429) return { ok: false, error: "Слишком много запросов, подождите минуту." };
      return { ok: false, error: "Помощник сейчас недоступен. Попробуйте позже." };
    }
  });

/** Запись «что сделано» в историю задачи без смены этапа. */
export const noteTask = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d+$/), note: z.string().trim().min(2).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const s = await staff();
    if (!s) return denied;
    const t = await getTask(data.id);
    if (!t) return { ok: false as const, error: "Задача не найдена." };
    if (s.role !== "owner" && t.assigneePhone && t.assigneePhone !== s.phone) return { ok: false as const, error: "Эту задачу ведёт другой мастер." };
    await logEvent(data.id, s.phone, `Сделано: ${data.note}`);
    return { ok: true as const };
  });
