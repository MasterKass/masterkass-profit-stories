import { createServerFn } from "@tanstack/react-start";
import { newTopicSchema, statusAfterSave, topicIdSchema, topicSchema } from "./blog-topics";
import { voiceInput } from "./blog-voice";

/** Редакция блога открыта только владельцам: роль берётся из сессии, а не из запроса. */
async function owner() {
  const { readSession } = await import("./session.server");
  const s = await readSession();
  if (s?.role !== "owner") throw new Error("Нет доступа");
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "no-store");
  return s.phone.replace(/\D/g, "");
}

export const listBlogTopics = createServerFn({ method: "POST" }).handler(async () => {
  await owner();
  const { listTopics } = await import("./blog-topics.server");
  return listTopics();
});

export const addBlogTopic = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => newTopicSchema.parse(d))
  .handler(async ({ data }) => {
    const phone = await owner();
    const { addTopic } = await import("./blog-topics.server");
    return addTopic(phone, data.title);
  });

export const saveBlogTopic = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => topicSchema.parse(d))
  .handler(async ({ data }) => {
    await owner();
    const { saveTopic } = await import("./blog-topics.server");
    return { topic: await saveTopic({ ...data, status: statusAfterSave(data.status, data.notes) }) };
  });

export const deleteBlogTopic = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => topicIdSchema.parse(d))
  .handler(async ({ data }) => {
    await owner();
    const { deleteTopic } = await import("./blog-topics.server");
    return { ok: await deleteTopic(data.id) };
  });

export const transcribeBlogStory = createServerFn({ method: "POST" })
  .inputValidator(voiceInput)
  .handler(async ({ data }) => {
    await owner();
    const { transcribeAudio, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const result = await transcribeAudio({
        model: "openai/gpt-transcribe", file: data, language: "ru",
        prompt: "Рассказ мастера о кассах Эвотор, ФН, ОФД, Честном ЗНАКе и маркировке.",
      });
      const text = (typeof result === "string" ? result : result.text).trim();
      return text ? { text, error: "" } : { text: "", error: "Речь не распознана. Запишите рассказ ещё раз." };
    } catch (e) {
      if (e instanceof GatewayError) {
        console.error("blog transcription", e.code, e.httpStatus, e.ids);
        if (e.httpStatus === 402) return { text: "", error: "Недостаточно средств Lovable для распознавания записи." };
      }
      return { text: "", error: "Не удалось распознать запись. Она осталась здесь: можно прослушать и повторить распознавание." };
    }
  });
