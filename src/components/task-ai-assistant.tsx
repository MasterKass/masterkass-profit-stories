import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, Check, Mic, Paperclip, Plus, Sparkles, Square, X } from "lucide-react";
import { planFromSpeech } from "@/lib/task-ai.functions";
import { MAX_AI_IMAGE_BYTES, MAX_AI_IMAGES, type AiPlan } from "@/lib/task-ai";
import { ATTACHMENT_ACCEPT, attachmentError } from "@/lib/task-attachments";
import { masterName, PIPELINES, stageName, type BoardTask, type Master } from "@/lib/task-board";

type Recognition = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const recognitionCtor = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"] ?? null) as (new () => Recognition) | null;
};
const readImage = (f: File) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = bad; r.readAsDataURL(f); });
const when = (iso: string) => new Date(iso).toLocaleString("ru-RU", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });

type Props = { tasks: BoardTask[]; masters: Master[]; onApply: (plan: AiPlan, files: File[]) => Promise<string | null> };

/** Умная строка вверху кабинета мастера: голос или текст плюс файлы → AI предлагает изменения задачи, мастер подтверждает. */
export function TaskAiAssistant({ tasks, masters, onApply }: Props) {
  const ask = useServerFn(planFromSpeech);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [plan, setPlan] = useState<{ plan: AiPlan; files: File[]; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const rec = useRef<Recognition | null>(null);
  const base = useRef("");
  useEffect(() => () => rec.current?.stop(), []);

  const toggleVoice = () => {
    if (listening) { rec.current?.stop(); return; }
    const Ctor = recognitionCtor();
    if (!Ctor) { setErr("Этот браузер не умеет распознавать речь. Откройте кабинет в Chrome или нажмите микрофон на клавиатуре телефона."); return; }
    const r = new Ctor();
    r.lang = "ru-RU"; r.continuous = true; r.interimResults = true;
    base.current = text ? `${text.trim()} ` : "";
    r.onresult = (e) => {
      let fin = "", tmp = "";
      for (let i = 0; i < e.results.length; i++) { const res = e.results[i]; const t = res?.[0]?.transcript ?? ""; if (res?.isFinal) fin += t; else tmp += t; }
      setText(`${base.current}${fin}${tmp}`);
    };
    r.onerror = (e) => { if (e.error === "not-allowed") setErr("Разрешите доступ к микрофону в настройках браузера."); };
    r.onend = () => setListening(false);
    rec.current = r; setErr(""); setDone(""); setListening(true); r.start();
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    rec.current?.stop();
    const v = text.trim();
    if (!v && !files.length) return;
    setBusy(true); setErr(""); setDone(""); setPlan(null);
    try {
      const imgs = files.filter((f) => /^image\/(png|jpe?g|webp)$/.test(f.type) && f.size <= MAX_AI_IMAGE_BYTES).slice(0, MAX_AI_IMAGES);
      const r = await ask({ data: {
        text: v || "Посмотри прикреплённые файлы.",
        images: await Promise.all(imgs.map(readImage)),
        files: files.map((f) => f.name.slice(0, 200)).slice(0, 10),
        tasks: tasks.filter((t) => t.status !== "done").slice(0, 200).map((t) => ({ id: t.id, title: t.title.slice(0, 300), client: [t.companyName ?? t.name, t.contactPhone ?? t.phone, t.address].filter(Boolean).join(", ").slice(0, 300), pipeline: t.pipeline, stage: t.stage, next: (t.nextAction ?? "").slice(0, 400) })),
        masters,
      } });
      if (r.ok) setPlan({ plan: r.plan, files, text: v }); else setErr(r.error);
    } catch { setErr("Помощник сейчас недоступен. Попробуйте позже."); }
    setBusy(false);
  };

  const confirm = async () => {
    if (!plan) return;
    setBusy(true); setErr("");
    const e = await onApply(plan.plan, plan.files);
    setBusy(false);
    if (e) { setErr(e); return; }
    setDone(plan.plan.taskId ? "Задача обновлена." : "Новая задача создана."); setPlan(null); setText(""); setFiles([]);
  };

  const p = plan?.plan;
  const task = p?.taskId ? tasks.find((t) => t.id === p.taskId) : undefined;
  const rows: [string, string][] = p ? [
    [task ? "Задача" : "Новая задача", task ? `${task.title}${task.companyName ?? task.name ? ` · ${task.companyName ?? task.name}` : ""}` : `${p.title}${p.clientName ? ` · ${p.clientName}` : ""}`],
    ["Воронка", PIPELINES[p.pipeline].label],
    ...(p.stage ? [["Новый этап", stageName(p.pipeline, p.stage)] as [string, string]] : []),
    ...(p.note ? [["В историю", p.note] as [string, string]] : []),
    ...(p.nextAt ? [["Следующий шаг", `${p.nextAction} · ${when(p.nextAt)}`] as [string, string]] : []),
    ...(p.assigneePhone ? [["Ответственный", masterName(masters, p.assigneePhone)] as [string, string]] : []),
    ...(plan && plan.files.length ? [["Файлы", plan.files.map((f) => f.name).join(", ")] as [string, string]] : []),
  ] : [];

  return (
    <div className="mk-ai-box" aria-label="AI-помощник мастера">
      <p className="mk-cab-kicker"><Sparkles size={14} aria-hidden="true" />AI-помощник мастера</p>
      <form className="mk-ai-form" onSubmit={send}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label="Что сделано по клиенту"
          placeholder={listening ? "Слушаю… говорите свободно" : "Скажите или напишите, что сделали и какой следующий шаг"}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        {files.length > 0 && (
          <ul className="mk-ai-files" aria-label="Прикреплённые файлы">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`}><Paperclip size={13} aria-hidden="true" /><span>{f.name}</span>
                <button type="button" aria-label={`Убрать файл ${f.name}`} onClick={() => setFiles((c) => c.filter((_, j) => j !== i))}><X size={13} /></button></li>
            ))}
          </ul>
        )}
        <input ref={fileRef} type="file" multiple hidden accept={ATTACHMENT_ACCEPT} onChange={(e) => {
          const list = Array.from(e.target.files ?? []); e.target.value = "";
          const bad = list.map((f) => attachmentError(f.name, f.size) && `${f.name}: ${attachmentError(f.name, f.size)}`).find(Boolean);
          if (bad) setErr(bad); else setFiles((c) => [...c, ...list].slice(0, 5));
        }} />
        <div className="mk-ai-bar">
          <button type="button" className="mk-icon-btn mk-icon-plain" aria-label="Прикрепить файл" onClick={() => fileRef.current?.click()}><Plus className="h-5 w-5" /></button>
          <div className="flex items-center gap-1">
            <button type="button" className="mk-icon-btn mk-icon-plain mk-ai-mic" data-on={listening} aria-label={listening ? "Остановить запись" : "Надиктовать голосом"} aria-pressed={listening} onClick={toggleVoice}>
              {listening ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
            </button>
            <button type="submit" disabled={busy || (!text.trim() && !files.length)} aria-label="Отправить помощнику" className="mk-ai-send"><ArrowUp className="h-5 w-5" /></button>
          </div>
        </div>
      </form>
      {busy && !plan && <p className="mk-cab-muted" role="status">Помощник разбирает сообщение…</p>}
      {err && <p className="mk-cp-err" role="alert">{err}</p>}
      {done && <p className="mk-ai-done" role="status"><Check size={14} aria-hidden="true" />{done}</p>}
      {p && (
        <div className="mk-ai-plan" role="region" aria-label="Предложение помощника">
          {p.summary && <p className="mk-ai-summary">{p.summary}</p>}
          <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="mk-ai-actions">
            <button type="button" className="mk-ai-ok" disabled={busy} onClick={() => void confirm()}><Check size={16} aria-hidden="true" />{busy ? "Сохраняю…" : "Применить"}</button>
            <button type="button" className="mk-ai-ghost" disabled={busy} onClick={() => setPlan(null)}>Изменить</button>
          </div>
        </div>
      )}
    </div>
  );
}
