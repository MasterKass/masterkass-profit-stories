import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, FileText, Image, Paperclip, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadTaskFile, removeTaskFile, taskFiles, uploadTaskFile } from "@/lib/task-attachments.functions";
import { ATTACHMENT_ACCEPT, MAX_TASK_ATTACHMENTS, attachmentError, attachmentMime, fileSizeLabel, type DemoAttachment, type TaskAttachment } from "@/lib/task-attachments";

type Props = { taskId: string; demo: boolean; demoFiles: DemoAttachment[]; onDemoFiles: (files: DemoAttachment[]) => void; onChange: (text: string) => void };

export function TaskAttachments({ taskId, demo, demoFiles, onDemoFiles, onChange }: Props) {
  const list = useServerFn(taskFiles);
  const upload = useServerFn(uploadTaskFile);
  const download = useServerFn(downloadTaskFile);
  const remove = useServerFn(removeTaskFile);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const [files, setFiles] = useState<TaskAttachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const visible = demo ? demoFiles : files;
  useEffect(() => {
    let active = true;
    if (!demo) void list({ data: { taskId } }).then((r) => { if (active) { if (r.ok) setFiles(r.files); else setError(r.error); } }).catch(() => { if (active) setError("Не удалось загрузить файлы. Откройте задачу повторно."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; urls.current.forEach((url) => URL.revokeObjectURL(url)); };
  }, [taskId, demo]);

  const attach = async (selected: File[]) => {
    setBusy(true); setError("");
    let current = [...demoFiles];
    let count = visible.length;
    try {
      for (const file of selected) {
        const validation = attachmentError(file.name, file.size);
        if (validation) throw new Error(`${file.name}: ${validation}`);
        if (count >= MAX_TASK_ATTACHMENTS) throw new Error("В задаче можно хранить до 20 файлов.");
        if (demo) {
          const mime = attachmentMime(file.name, new Uint8Array(await file.arrayBuffer()));
          if (!mime) throw new Error("Содержимое файла не соответствует формату.");
          current = [{ id: crypto.randomUUID(), name: file.name, mime, size: file.size, url: URL.createObjectURL(file), at: new Date().toISOString(), by: "Вы (предпросмотр)" }, ...current];
          onDemoFiles(current);
        } else {
          const form = new FormData(); form.set("taskId", taskId); form.set("file", file);
          const r = await upload({ data: form });
          if (!r.ok) throw new Error(r.error);
          setFiles((items) => [r.file, ...items]);
        }
        count++; onChange(`Прикреплён файл: ${file.name}`);
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось прикрепить файл. Повторите."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const fileUrl = async (file: TaskAttachment) => {
    if (demo) {
      const saved = demoFiles.find((x) => x.id === file.id);
      if (!saved) throw new Error("Файл не найден.");
      return saved.url;
    }
    const r = await download({ data: { taskId, id: file.id } });
    if (!r.ok) throw new Error(r.error);
    const bytes = Uint8Array.from(atob(r.file.base64.replace(/\s/g, "")), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: r.file.mime }));
    urls.current.push(url); return url;
  };
  const openFile = async (file: TaskAttachment, save: boolean) => {
    setBusy(true); setError("");
    try {
      const url = await fileUrl(file);
      if (!save && file.mime.startsWith("image/") && file.mime !== "image/heic") setPreview({ url, name: file.name });
      else {
        const link = document.createElement("a"); link.href = url; link.download = file.name;
        document.body.append(link); link.click(); link.remove();
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось открыть файл."); }
    finally { setBusy(false); }
  };
  const deleteFile = async (file: TaskAttachment) => {
    setBusy(true); setError("");
    try {
      if (demo) { const saved = demoFiles.find((x) => x.id === file.id); if (saved) URL.revokeObjectURL(saved.url); onDemoFiles(demoFiles.filter((x) => x.id !== file.id)); }
      else { const r = await remove({ data: { taskId, id: file.id } }); if (!r.ok) throw new Error(r.error); setFiles((items) => items.filter((x) => x.id !== file.id)); }
      setPreview(null); setConfirm(null); onChange(`Удалён файл: ${file.name}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось удалить файл."); }
    finally { setBusy(false); }
  };

  return <section className="mt-4 border-t border-border pt-4" aria-label="Файлы задачи" aria-busy={busy || loading}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="flex items-center gap-2 text-sm font-semibold"><Paperclip size={16} />Фото и файлы · {visible.length}</h4>
      <Button type="button" variant="outline" size="sm" disabled={busy || loading || visible.length >= MAX_TASK_ATTACHMENTS} onClick={() => input.current?.click()}><Paperclip />{busy ? "Подождите…" : "Прикрепить"}</Button>
      <input ref={input} type="file" multiple accept={ATTACHMENT_ACCEPT} className="hidden" aria-label="Добавить фото и файлы" onChange={(e) => void attach(Array.from(e.target.files ?? []))} />
    </div>
    <p className="mt-2 text-xs opacity-70">До 5 МБ на файл · до 20 файлов{demo ? " · в предпросмотре файлы не сохраняются на сервере" : ""}</p>
    {error && <p role="alert" className="mk-cp-err mt-2 text-sm">{error}</p>}
    {loading ? <p className="mt-3 text-sm opacity-70">Загрузка файлов…</p> : visible.length === 0 ? <p className="mt-3 text-sm opacity-60">Вложений пока нет</p> : <ul className="mt-3 grid gap-2" aria-label="Вложения задачи">
      {visible.map((file) => <li key={file.id} className="min-w-0 border-b border-border pb-2">
        <div className="flex min-w-0 items-center gap-1">
          <Button type="button" variant="ghost" className="h-auto min-w-0 flex-1 justify-start whitespace-normal px-1 py-2 text-left" disabled={busy} onClick={() => void openFile(file, false)}>
            {file.mime.startsWith("image/") ? <Image /> : <FileText />}<span className="min-w-0 break-all">{file.name}</span>
          </Button>
          <Button type="button" size="icon" variant="ghost" disabled={busy} title={`Скачать ${file.name}`} aria-label={`Скачать ${file.name}`} onClick={() => void openFile(file, true)}><Download /></Button>
          <Button type="button" size="icon" variant="ghost" disabled={busy} title={`Удалить ${file.name}`} aria-label={`Удалить ${file.name}`} onClick={() => setConfirm(file.id)}><Trash2 /></Button>
        </div>
        <p className="text-xs opacity-70">{fileSizeLabel(file.size)} · {new Date(file.at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {file.by}</p>
        {confirm === file.id && <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-xs">Удалить файл?</span><Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void deleteFile(file)}>Удалить</Button><Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>Отмена</Button></div>}
      </li>)}
    </ul>}
    {preview && <figure className="mt-3"><div className="mb-1 flex items-center justify-between gap-2"><figcaption className="min-w-0 break-all text-xs">{preview.name}</figcaption><Button type="button" size="icon" variant="ghost" title="Закрыть фото" aria-label="Закрыть фото" onClick={() => setPreview(null)}><X /></Button></div><img src={preview.url} alt={preview.name} className="max-h-80 w-full rounded object-contain" /></figure>}
  </section>;
}