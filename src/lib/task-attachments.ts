export const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
export const MAX_TASK_ATTACHMENTS = 20;
export const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip";
export type TaskAttachment = { id: string; name: string; mime: string; size: number; at: string; by: string };
export type DemoAttachment = TaskAttachment & { url: string };

export function canAccessTaskFiles(session: { role: string; phone: string } | null, task: { assigneePhone: string | null }): boolean {
  return !!session && (session.role === "owner" || (session.role === "engineer" && (!task.assigneePhone || task.assigneePhone === session.phone)));
}

export function attachmentError(name: string, size: number): string | null {
  if (!name.trim() || name.length > 180 || /[\\/\x00-\x1f\x7f]/.test(name)) return "Некорректное имя файла (до 180 символов).";
  if (!Number.isInteger(size) || size < 1) return "Пустой файл нельзя прикрепить.";
  if (size > MAX_ATTACHMENT_SIZE) return "Размер одного файла — не больше 5 МБ.";
  const ext = name.toLowerCase().split(".").pop();
  if (!ext || !ATTACHMENT_ACCEPT.split(",").includes(`.${ext}`)) return "Можно прикрепить фото, PDF, Word, Excel, TXT, CSV или ZIP.";
  return null;
}

/** Verify actual bytes, never trust the browser's MIME or extension alone. */
export function attachmentMime(name: string, bytes: Uint8Array): string | null {
  const ext = name.toLowerCase().split(".").pop();
  const starts = (...signature: number[]) => signature.every((n, i) => bytes[i] === n);
  const text = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if ((ext === "jpg" || ext === "jpeg") && starts(255, 216, 255)) return "image/jpeg";
  if (ext === "png" && starts(137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
  if (ext === "gif" && ["GIF87a", "GIF89a"].includes(text(0, 6))) return "image/gif";
  if (ext === "webp" && text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if ((ext === "heic" || ext === "heif") && text(4, 8) === "ftyp" && ["heic", "heix", "hevc", "hevx", "mif1"].includes(text(8, 12))) return "image/heic";
  if (ext === "pdf" && text(0, 5) === "%PDF-") return "application/pdf";
  if (["zip", "docx", "xlsx"].includes(ext ?? "") && starts(80, 75, 3, 4)) {
    return ext === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : ext === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/zip";
  }
  if ((ext === "doc" || ext === "xls") && starts(208, 207, 17, 224, 161, 177, 26, 225)) return ext === "doc" ? "application/msword" : "application/vnd.ms-excel";
  if (ext === "txt" || ext === "csv") {
    try { new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return null; }
    if (bytes.some((b) => b === 0)) return null;
    return ext === "csv" ? "text/csv" : "text/plain";
  }
  return null;
}

export function fileSizeLabel(size: number): string {
  return size >= 1024 * 1024 ? `${(size / (1024 * 1024)).toFixed(1)} МБ` : `${Math.max(1, Math.ceil(size / 1024))} КБ`;
}