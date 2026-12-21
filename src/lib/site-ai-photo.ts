import { SITE_AI_MAX_PHOTO } from "./site-ai";

/** Уменьшает фото в браузере до размера, который можно отправить помощнику. Вызывается только из обработчика нажатия. */
export async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [side, quality] of [[1600, 0.8], [1280, 0.7], [1024, 0.6], [800, 0.5]] as const) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.startsWith("data:image/jpeg;base64,") && url.length <= SITE_AI_MAX_PHOTO) return url;
    }
  } finally { bitmap.close(); }
  throw new Error("photo too large");
}
