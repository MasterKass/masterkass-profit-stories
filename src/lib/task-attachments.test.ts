import { describe, expect, it } from "vitest";
import { attachmentError, attachmentMime, canAccessTaskFiles } from "./task-attachments";

describe("Вложения задач", () => {
  it("принимает фото и PDF по содержимому", () => {
    expect(attachmentMime("касса.jpg", new Uint8Array([255, 216, 255, 224]))).toBe("image/jpeg");
    expect(attachmentMime("акт.pdf", new TextEncoder().encode("%PDF-1.7\n"))).toBe("application/pdf");
  });
  it("не принимает исполняемый файл под видом фотографии", () => {
    expect(attachmentMime("касса.jpg", new TextEncoder().encode("<script>alert(1)</script>"))).toBeNull();
    expect(attachmentError("run.exe", 10)).not.toBeNull();
  });
  it("ограничивает файл пятью мегабайтами и запрещает пустые файлы", () => {
    expect(attachmentError("касса.png", 5 * 1024 * 1024)).toBeNull();
    expect(attachmentError("касса.png", 5 * 1024 * 1024 + 1)).not.toBeNull();
    expect(attachmentError("акт.pdf", 0)).not.toBeNull();
  });
  it("не принимает пути и управляющие символы вместо имени", () => {
    expect(attachmentError("../акт.pdf", 100)).not.toBeNull();
    expect(attachmentError("акт\n.pdf", 100)).not.toBeNull();
  });
  it("владелец и назначенный мастер имеют доступ", () => {
    const task = { assigneePhone: "+79034021777" };
    expect(canAccessTaskFiles({ role: "owner", phone: "+79000000001" }, task)).toBe(true);
    expect(canAccessTaskFiles({ role: "engineer", phone: "+79034021777" }, task)).toBe(true);
  });
  it("посторонний мастер, клиент и гость не имеют доступа", () => {
    const task = { assigneePhone: "+79034021777" };
    expect(canAccessTaskFiles({ role: "engineer", phone: "+79000000001" }, task)).toBe(false);
    expect(canAccessTaskFiles({ role: "director", phone: "+79034021777" }, task)).toBe(false);
    expect(canAccessTaskFiles(null, task)).toBe(false);
  });
  it("мастер имеет доступ к неназначенной общей задаче", () => {
    expect(canAccessTaskFiles({ role: "engineer", phone: "+79034021777" }, { assigneePhone: null })).toBe(true);
  });
});