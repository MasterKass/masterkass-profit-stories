import { z } from "zod";

/** Тема блога в «Хозяине»: от идеи до опубликованной статьи. Текст самой статьи здесь не хранится — он живёт в content/blog. */
export const TOPIC_STATUSES = [
  { value: "idea", label: "Идея" },
  { value: "notes", label: "Рассказ записан" },
  { value: "draft", label: "Статья собирается" },
  { value: "review", label: "На проверке" },
  { value: "published", label: "Опубликовано" },
] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number]["value"];
const STATUS_VALUES = TOPIC_STATUSES.map((s) => s.value) as [TopicStatus, ...TopicStatus[]];
export const topicStatusLabel = (status: string) => TOPIC_STATUSES.find((s) => s.value === status)?.label ?? status;

export type BlogTopic = { id: number; title: string; notes: string; status: TopicStatus; updatedAt: string };

const title = z.string().trim().min(3, "Напишите тему хотя бы в три буквы").max(200, "Тема длиннее 200 знаков");
export const newTopicSchema = z.object({ title });
export const topicIdSchema = z.object({ id: z.number().int().positive() });
export const topicSchema = topicIdSchema.extend({
  title,
  notes: z.string().trim().max(8000, "Рассказ длиннее 8000 знаков"),
  status: z.enum(STATUS_VALUES),
});

/** Как только к идее появился рассказ, тема сама становится «Рассказ записан»; остальные статусы ставит человек. */
export function statusAfterSave(status: TopicStatus, notes: string): TopicStatus {
  return status === "idea" && notes.trim() ? "notes" : status;
}

/** Готовый текст для чата Lovable: тема, рассказ автора и условия сборки статьи. */
export function topicBrief(topic: Pick<BlogTopic, "title" | "notes">): string {
  const notes = topic.notes.trim();
  return [
    `Тема для блога: ${topic.title.trim()}`,
    "",
    "Рассказ Дениса:",
    notes || "(рассказ ещё не записан)",
    "",
    "Собери из этого статью для блога Мастер Касс в стиле Дениса. Только по фактам из рассказа: без выдуманных случаев и цифр. Оставь статью черновиком, пока Денис её не утвердит.",
  ].join("\n");
}
