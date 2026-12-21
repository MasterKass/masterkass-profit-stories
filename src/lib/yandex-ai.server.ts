import { z } from "zod";

// Self-hosted deployments must not silently send CRM data to another provider.
export function usesYandexAi(): boolean {
  return Boolean(process.env["DATABASE_URL"] || process.env["YANDEX_API_KEY"] || process.env["YANDEX_FOLDER_ID"]);
}

export class YandexAiError extends Error {
  constructor(public readonly code: string, public readonly httpStatus = 0) {
    super("Yandex AI request failed");
  }
}

const completion = z.object({
  result: z.object({
    alternatives: z.array(z.object({
      status: z.union([z.string(), z.number()]),
      message: z.object({ text: z.string().max(100_000) }),
    })),
  }),
});

export async function answerYandexAi(input: {
  instructions: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  schema?: object;
}): Promise<string> {
  const key = process.env["YANDEX_API_KEY"]?.trim();
  const folder = process.env["YANDEX_FOLDER_ID"]?.trim();
  if (!key || !folder) throw new YandexAiError("configuration");
  let response: Response;
  try {
    response = await fetch("https://ai.api.cloud.yandex.net/foundationModels/v1/completion", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Api-Key ${key}`, "x-folder-id": folder, "x-data-logging-enabled": "false" },
      body: JSON.stringify({
        modelUri: `gpt://${folder}/yandexgpt/latest`,
        completionOptions: { stream: false, temperature: 0.3, maxTokens: "4000" },
        messages: [{ role: "system", text: input.instructions }, ...input.messages.map((m) => ({ role: m.role, text: m.content }))],
        ...(input.schema ? { jsonSchema: { schema: input.schema } } : {}),
      }),
    });
  } catch {
    throw new YandexAiError("network");
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new YandexAiError("provider", response.status);
  }
  let parsed: ReturnType<typeof completion.safeParse>;
  try { parsed = completion.safeParse(await response.json()); }
  catch { throw new YandexAiError("invalid_response"); }
  if (!parsed.success) throw new YandexAiError("invalid_response");
  const alternative = parsed.data.result.alternatives[0];
  if (!alternative || (alternative.status !== "ALTERNATIVE_STATUS_FINAL" && alternative.status !== 3)) {
    throw new YandexAiError("incomplete");
  }
  const text = alternative.message.text.trim();
  if (!text) throw new YandexAiError("empty_response");
  return text;
}

const recognition = z.object({ result: z.object({ textAnnotation: z.object({ fullText: z.string().max(200_000).optional() }).optional() }) });

/** Читает текст на фото через Яндекс Vision OCR: снимок остаётся у того же провайдера, что и разговор. */
export async function readYandexPhoto(input: { mime: "JPEG" | "PNG"; base64: string }): Promise<string> {
  const key = process.env["YANDEX_API_KEY"]?.trim();
  const folder = process.env["YANDEX_FOLDER_ID"]?.trim();
  if (!key || !folder) throw new YandexAiError("configuration");
  let response: Response;
  try {
    response = await fetch("https://ocr.api.cloud.yandex.net/ocr/v1/recognizeText", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Api-Key ${key}`, "x-folder-id": folder, "x-data-logging-enabled": "false" },
      body: JSON.stringify({ mimeType: input.mime, languageCodes: ["ru", "en"], model: "page", content: input.base64 }),
    });
  } catch {
    throw new YandexAiError("network");
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new YandexAiError("provider", response.status);
  }
  let parsed: ReturnType<typeof recognition.safeParse>;
  try { parsed = recognition.safeParse(await response.json()); }
  catch { throw new YandexAiError("invalid_response"); }
  if (!parsed.success) throw new YandexAiError("invalid_response");
  return parsed.data.result.textAnnotation?.fullText?.trim() ?? "";
}
