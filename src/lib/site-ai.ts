import { z } from "zod";

export const SITE_AI_MAX_TEXT = 2000;
export const SITE_AI_PHOTO_TEXT = 1500;
// Фото уменьшается в браузере; предел держим ниже обычного ограничения сервера на размер запроса.
export const SITE_AI_MAX_PHOTO = 900_000;
export const NO_PHOTO_TEXT = "текст не распознан";
export const siteAiInput = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(12000),
    // Текст, который помощник раньше прочитал на фото клиента: сами фото повторно не пересылаются.
    photoText: z.string().trim().max(SITE_AI_PHOTO_TEXT).optional(),
  })).min(1).max(20),
  // Фото экрана кассы или чека к последнему вопросу.
  photo: z.string().max(SITE_AI_MAX_PHOTO).regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/).optional(),
}).refine((d) => d.messages.every((m) => m.role === "user" || m.photoText === undefined), "Фото может приложить только клиент.").refine((d) => d.messages.every((m) => m.role !== "user" || m.content.length <= SITE_AI_MAX_TEXT), "Вопрос слишком длинный.").refine((d) => d.messages.at(-1)?.role === "user", "Последнее сообщение должно быть вопросом.");
export type SiteAiInput = z.infer<typeof siteAiInput>;
export type SiteAiResult = { ok: true; text: string; photoText?: string } | { ok: false; error: string };

// Minimize accidental contact disclosure; this is not full anonymization.
export function withoutContacts(text: string): string {
  return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[почта скрыта]")
    .replace(/(?:\+7|8|7)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/g, "[телефон скрыт]");
}
/** Текст с фото попадает в разговор как обычные слова клиента, с пометкой, откуда он взят. */
export function withPhotoText(content: string, photoText?: string): string {
  if (photoText === undefined) return content;
  const seen = photoText.trim();
  return `${content}\n[Клиент приложил фото. ${seen && seen !== NO_PHOTO_TEXT ? `Текст на фото: «${seen}»` : "Текст на фото прочитать не удалось"}]`;
}
/** photoText — текст с фото, приложенного к последнему вопросу в этом запросе. */
export function siteAiMessages(data: SiteAiInput, photoText?: string) {
  const last = data.messages.length - 1;
  return data.messages.map((m, i) => ({ role: m.role, content: withoutContacts(withPhotoText(m.content, i === last && photoText !== undefined ? photoText : m.photoText)) }));
}
