import { createServerFn } from "@tanstack/react-start";
import { newTopicSchema, statusAfterSave, topicIdSchema, topicSchema } from "./blog-topics";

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
