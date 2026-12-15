import { z } from "zod";

export const SITE_AI_MAX_TEXT = 2000;
export const siteAiInput = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(12000),
  })).min(1).max(20),
}).refine((d) => d.messages.every((m) => m.role !== "user" || m.content.length <= SITE_AI_MAX_TEXT), "Вопрос слишком длинный.").refine((d) => d.messages.at(-1)?.role === "user", "Последнее сообщение должно быть вопросом.");
export type SiteAiInput = z.infer<typeof siteAiInput>;
export type SiteAiResult = { ok: true; text: string } | { ok: false; error: string };

// Minimize accidental contact disclosure; this is not full anonymization.
export function withoutContacts(text: string): string {
  return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[почта скрыта]")
    .replace(/(?:\+7|8|7)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/g, "[телефон скрыт]");
}
export function siteAiMessages(data: SiteAiInput) {
  return data.messages.map((m) => ({ role: m.role, content: withoutContacts(m.content) }));
}
