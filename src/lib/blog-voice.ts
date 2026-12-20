import { z } from "zod";

export const MAX_VOICE_BYTES = 10 * 1024 * 1024;
export const MAX_VOICE_SECONDS = 300;
export const voiceFileSchema = z.custom<Blob>((v) => v instanceof Blob, "Запись не получена")
  .refine((v) => v.size >= 1024, "Запись слишком короткая. Запишите рассказ ещё раз.")
  .refine((v) => v.size <= MAX_VOICE_BYTES, "Запись больше 10 МБ. Запишите более короткий фрагмент.")
  .refine((v) => ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/x-wav"].includes(v.type.split(";")[0] ?? ""), "Формат записи не поддерживается");

export function voiceInput(value: unknown): Blob {
  if (!(value instanceof FormData)) throw new Error("Запись не получена");
  return voiceFileSchema.parse(value.get("audio"));
}

/** Append dictation without rewriting or truncating the author's current text. */
export function appendStory(story: string, transcription: string): string {
  const text = transcription.trim();
  return text ? `${story}${story ? "\n\n" : ""}${text}` : story;
}