import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { PIPELINES, taskNumber, type PipelineId } from "./task-board";
import { parseAiPlan, type AiPlan } from "./task-ai";
import { answerYandexAi, usesYandexAi, YandexAiError } from "./yandex-ai.server";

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

type PlanInput = {
  text: string; images: string[]; files: string[];
  tasks: Array<{ id: string; title: string; client: string; pipeline: PipelineId; stage: string; next: string }>;
  masters: Array<{ phone: string; name: string }>;
};

export async function proposeTaskPlan(data: PlanInput): Promise<{ ok: true; plan: AiPlan } | { ok: false; error: string }> {
    const pipes = Object.entries(PIPELINES).map(([id, p]) => `${id} «${p.label}»: ${p.stages.map((s) => `${s[0]}=${s[1]}`).join(", ")}`).join("\n");
    const list = data.tasks.map((t) => `#${taskNumber(t.id)} [${t.pipeline}/${t.stage}] ${t.title} · ${t.client}${t.next ? ` · шаг: ${t.next}` : ""}`).join("\n") || "нет";
    const now = new Date().toLocaleString("ru-RU", { timeZone: "Europe/Moscow", weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const prompt = `Сейчас (Москва): ${now}\n\nВоронки и этапы:\n${pipes}\n\nМастера: ${data.masters.map((m) => `${m.name} ${m.phone}`).join(", ")}\n\nОткрытые задачи:\n${list}\n\n${data.files.length ? `Мастер прикрепил файлы: ${data.files.join(", ")}\n\n` : ""}Сообщение мастера:\n${data.text || "(см. снимок)"}`;
    const content: Array<{ type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "auto" }> = [{ type: "input_text", text: prompt }];
    for (const img of data.images) content.push({ type: "input_image", image_url: img, detail: "auto" });
    try {
      let out = "";
      if (usesYandexAi()) {
        if (data.images.length) return { ok: false, error: "Сейчас помощник Яндекса работает с текстом. Опишите, что видно на снимке; вложения задачи останутся на месте." };
        out = await answerYandexAi({ instructions: SYSTEM, messages: [{ role: "user", content: prompt }], schema: SCHEMA });
      } else {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: SYSTEM,
        input: [{ role: "user", content }],
        text: { format: { type: "json_schema", name: "task_plan", strict: true, schema: SCHEMA } },
      });
      for (const item of res.output ?? []) if (item.type === "message") for (const c of item.content) if (c.type === "output_text") out += c.text;
      }
      const plan = parseAiPlan(out, data.tasks, data.masters.map((m) => m.phone));
      return plan ? { ok: true, plan } : { ok: false, error: "Не понял, что изменить. Уточните клиента и что сделано." };
    } catch (e) {
      if (e instanceof YandexAiError) console.error("planFromSpeech: yandex", e.code, e.httpStatus);
      else if (e instanceof GatewayError) console.error("planFromSpeech: gateway", e.code, e.httpStatus, e.ids);
      else console.error("planFromSpeech: application failure");
      if (e instanceof YandexAiError && e.httpStatus === 429) return { ok: false, error: "Слишком много запросов, подождите минуту." };
      if (e instanceof GatewayError && e.httpStatus === 402) return { ok: false, error: "Закончились средства на AI. Пополните баланс." };
      if (e instanceof GatewayError && e.httpStatus === 429) return { ok: false, error: "Слишком много запросов, подождите минуту." };
      return { ok: false, error: "Помощник сейчас недоступен. Попробуйте позже." };
    }
}
