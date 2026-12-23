import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { supportSchema } from "./support";
import { readSession } from "./session.server";
import { clientIntakeAllowed } from "./client-referral";
import { attachmentError, attachmentMime } from "./task-attachments";
import { z } from "zod";

export const submitSupport = createServerFn({ method: "POST" }).inputValidator(async (input: FormData) => {
  if (!(input instanceof FormData)) throw new Error("Проверьте форму обращения.");
  const company = z.string().max(200).parse(input.get("company") ?? "");
  const data = supportSchema.parse({ requestId: input.get("requestId"), registerBrand: input.get("registerBrand") || undefined, category: input.get("category"), name: input.get("name") ?? undefined, ref: input.get("ref") ?? undefined, phone: input.get("phone"), problem: input.get("problem") ?? undefined, consent: input.get("consent") === "true" });
  if (company.trim()) return { data, trapped: true as const };
  const file = input.get("photo");
  if (file == null) return { data };
  if (!(file instanceof File)) throw new Error("Выберите фото.");
  const error = attachmentError(file.name, file.size);
  if (error) throw new Error(error);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = attachmentMime(file.name, bytes);
  if (!mime?.startsWith("image/")) throw new Error("Прикрепите фото JPG, PNG, WebP, GIF или HEIC.");
  return { data, photo: { name: file.name, mime, bytes } };
}).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  // Never save a trapped submission, resolve referrals or read its attachment.
  if ("trapped" in data) return { ok: true as const, id: "0" };
  if (!clientIntakeAllowed((await readSession())?.role, !!data.data.ref)) return { ok: false as const, error: "Отправьте ссылку клиенту. Обращение и согласие он должен отправить самостоятельно." };
  try {
    const { resolveClientInvitation } = await import("./client-referral.server");
    const referral = data.data.ref ? await resolveClientInvitation(data.data.ref) : undefined;
    const { saveSupport } = await import("./support.server");
    const id = await saveSupport(data.data, "photo" in data ? data.photo : undefined, referral);
    return { ok: true as const, id };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error && error.message.includes("support_rate_limit")
      ? "Вы уже отправили несколько обращений. Попробуйте через час."
      : "Не удалось сохранить обращение. Проверьте связь и попробуйте снова." };
  }
});
