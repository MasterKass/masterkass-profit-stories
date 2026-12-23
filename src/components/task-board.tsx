import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useServerFn } from "@tanstack/react-start";
import { useSearch } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, History, Plus, X } from "lucide-react";
import { demoTasks, demoTaskHistory } from "@/lib/task-board-demo";
import { TaskNarrative } from "@/components/task-narrative";
import { TaskClientBlock, TaskClientLine } from "@/components/task-client";
import { TaskNotifications } from "@/components/task-notifications";
import { TaskAttachments } from "@/components/task-attachments";
import { TaskAiAssistant } from "@/components/task-ai-assistant";
import { noteTask } from "@/lib/task-ai.functions";
import { uploadTaskFile } from "@/lib/task-attachments.functions";
import type { AiPlan } from "@/lib/task-ai";
import type { DemoAttachment } from "@/lib/task-attachments";
import { crmSuggest } from "@/lib/crm.functions";
import type { CrmCompany, CrmContact } from "@/lib/crm";
import { Button } from "@/components/ui/button";
import { initialTaskMaster, searchTasks, taskClientName, taskEntry, taskIdFromNumber, taskNeedsMaster, taskNumber, taskTone } from "@/lib/task-board";
import { addMyTask, assignTask, findMyTask, moveStage, myTasks, planNext, taskHistory } from "@/lib/task-board.functions";
import { activeTasks, aiRole, completedTasks, doneThisMonth, nextActionState, PIPELINE_IDS, PIPELINES, sortTasksForList, sourceLabel, stageMoveText, statusForStage, masterName, TASK_MASTERS, type BoardTask, type Master, type PipelineId, type TaskEvent } from "@/lib/task-board";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
const fmtTime = (iso: string) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const stageLabel = (t: BoardTask) => PIPELINES[t.pipeline].stages.find((x) => x[0] === t.stage)?.[1] ?? t.stage;
const rub = (n: number) => `${n.toLocaleString("ru-RU")} ₽`;

/** Доска задач мастера: заявки с сайта и служебные задачи из очереди mk_tasks плюс собственные задачи.
 * notifySlot — узел внизу страницы, куда переносится блок уведомлений (колокольчик). */
export function TaskBoard({ notifySlot = null }: { notifySlot?: HTMLElement | null }) {
  const requestedTask = useSearch({ from: "/engineer" }).task;
  const qc = useQueryClient();
  const list = useServerFn(myTasks);
  const find = useServerFn(findMyTask);
  const add = useServerFn(addMyTask);
  const move = useServerFn(moveStage);
  const plan = useServerFn(planNext);
  const assign = useServerFn(assignTask);
  const history = useServerFn(taskHistory);
  const noteFn = useServerFn(noteTask);
  const uploadFn = useServerFn(uploadTaskFile);
  const [masters, setMasters] = useState<Master[]>(TASK_MASTERS);
  const [isOwner, setIsOwner] = useState(true);
  const [me, setMe] = useState("");
  const openedFromPush = useRef<string | null>(null);
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [knownHistory, setKnownHistory] = useState<Record<string, TaskEvent[]>>({});
  const [aiNotes, setAiNotes] = useState<Record<string, string>>({});
  const [demoEvents, setDemoEvents] = useState<Record<string, TaskEvent[]>>({});
  const [demoFiles, setDemoFiles] = useState<Record<string, DemoAttachment[]>>({});
  const demoFileUrls = useRef<string[]>([]);
  useEffect(() => () => { demoFileUrls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  const [pipe, setPipe] = useState<PipelineId>("service");
  const [listTab, setListTab] = useState(true);
  const [doneTab, setDoneTab] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [entryMsg, setEntryMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const stepsRef = useRef<HTMLDivElement>(null);
  const [nextAt, setNextAt] = useState("");
  const [tasks, setTasks] = useState<BoardTask[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<BoardTask | null>(null);
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [searchHit, setSearchHit] = useState<BoardTask | null>(null);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    setSearchHit(null);
    const id = taskIdFromNumber(query);
    if (demo || !id) return;
    let cancelled = false;
    const timer = setTimeout(() => { void find({ data: { id } }).then((r) => { if (!cancelled) setSearchHit(r.task); }).catch(() => { if (!cancelled) setErr("Не удалось найти заявку. Повторите поиск."); }); }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, demo]);
  const suggest = useServerFn(crmSuggest);
  const emptyClient = { name: "", phone: "", inn: "", companyName: "", address: "", contactId: "", companyId: "" };
  const [client, setClient] = useState(emptyClient);
  const [cq, setCq] = useState("");
  const [hits, setHits] = useState<{ contacts: CrmContact[]; companies: CrmCompany[] }>({ contacts: [], companies: [] });
  useEffect(() => {
    if (cq.trim().length < 2) { setHits({ contacts: [], companies: [] }); return; }
    const h = setTimeout(async () => { const r = await suggest({ data: { q: cq.trim() } }); setHits({ contacts: r.contacts, companies: r.companies }); }, 200);
    return () => clearTimeout(h);
  }, [cq]);
  const pickContact = (c: CrmContact) => { setClient((x) => ({ ...x, name: c.name ?? "", phone: c.phone ? `+${c.phone}` : "", contactId: c.id, companyId: c.companyId ?? x.companyId, companyName: c.companyName ?? x.companyName, inn: c.companyInn ?? x.inn })); setCq(""); };
  const pickCompany = (c: CrmCompany) => { setClient((x) => ({ ...x, companyId: c.id, companyName: c.name ?? "", inn: c.inn ?? "", address: c.address ?? x.address, name: x.name || c.name || "" })); setCq(""); };
  const setField = (k: keyof typeof emptyClient, v: string) => setClient((x) => ({ ...x, [k]: v, ...(k === "phone" || k === "name" ? { contactId: "" } : {}), ...(k === "inn" ? { companyId: "" } : {}) }));

  const load = async () => {
    const r = await list();
    if (r.ok) { setTasks(r.tasks); setMasters(r.masters); setIsOwner(r.owner); setMe(r.me); setErr(null); setDemo(false); void qc.invalidateQueries({ queryKey: ["calendar-tasks"] }); }
    else if (r.error.includes("В предпросмотре")) { setDemo(true); setErr(null); setTasks((x) => (x.length ? x : demoTasks())); }
    else setErr(r.error);
  };
  useEffect(() => {
    let running = false;
    const refresh = async () => {
      if (running || document.visibilityState !== "visible") return;
      running = true;
      try { await load(); } catch { setErr("Не удалось обновить задачи. Повторим автоматически."); }
      finally { running = false; }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 30_000);
    const onVisible = () => { void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  const openTask = async (t: BoardTask) => {
    setOpen(t); setNote(""); setNextAt(""); setEntryMsg(null); setEvents([]);
    if (demo) { setEvents([...(demoEvents[t.id] ?? []), ...demoTaskHistory(t.id)]); return; }
    const r = await history({ data: { id: t.id } });
    if (r.ok) { setEvents(r.events); setKnownHistory((current) => ({ ...current, [t.id]: r.events })); }
  };
  useEffect(() => {
    if (!requestedTask) { openedFromPush.current = null; return; }
    if (openedFromPush.current === requestedTask) return;
    const task = tasks.find((t) => t.id === requestedTask);
    if (task) { openedFromPush.current = requestedTask; void openTask(task); return; }
    if (demo || !me) return;
    let cancelled = false;
    void find({ data: { id: requestedTask } }).then((r) => {
      if (cancelled) return;
      openedFromPush.current = requestedTask;
      if (r.task) void openTask(r.task); else setErr("Заявка не найдена или больше не доступна.");
    }).catch(() => { if (!cancelled) setErr("Не удалось открыть заявку. Повторите попытку."); });
    return () => { cancelled = true; };
  }, [tasks, requestedTask, me, demo]);
  const demoLog = (id: string, text: string) =>
    setDemoEvents((x) => ({ ...x, [id]: [{ at: new Date().toISOString(), by: "Вы (предпросмотр)", text }, ...(x[id] ?? [])] }));
  const reassign = async (t: BoardTask, phone: string) => {
    if (demo) {
      setTasks((x) => x.map((y) => y.id === t.id ? { ...y, assigneePhone: phone } : y));
      setOpen({ ...t, assigneePhone: phone });
      const text = `Ответственный: ${masterName(masters, phone)}`;
      demoLog(t.id, text); setEvents((e) => [{ at: new Date().toISOString(), by: "Вы (предпросмотр)", text }, ...e]); return;
    }
    setBusy(true);
    const r = await assign({ data: { id: t.id, assigneePhone: phone } });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setOpen({ ...t, assigneePhone: phone }); await load();
    const h = await history({ data: { id: t.id } }); if (h.ok) setEvents(h.events);
  };

  const month = useMemo(() => doneThisMonth(tasks), [tasks]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim() || undefined;
    setBusy(true);
    try {
      const r = await add({ data: { title: v("title") ?? "", description: v("description"), name: v("name"), inn: v("inn"), phone: v("phone"), address: v("address"), contactId: client.contactId || undefined, companyId: client.companyId || undefined, companyName: client.companyName || undefined, deadline: v("deadline"), pipeline: pipe, ...(v("assignee") ? { assigneePhone: v("assignee") } : {}), ...(v("amount") ? { amount: Number(v("amount")) } : {}) } });
      if (r.ok) { setForm(false); setClient(emptyClient); setDoneTab(false); setListTab(true); await load(); } else setErr(r.error);
    } catch { setErr("Проверьте поля: название задачи — от 3 символов, ИНН — 10 или 12 цифр либо пустое поле."); }
    setBusy(false);
  };

  const go = async (t: BoardTask, stage: string) => {
    const status = statusForStage(t.pipeline, stage);
    const showMoved = () => {
      if (status === "done") { setDoneTab(true); setListTab(false); }
      else if (doneTab) { setDoneTab(false); setListTab(false); setPipe(t.pipeline); }
      setTimeout(() => {
        const tabs = tabsRef.current;
        if (!tabs) return;
        tabs.scrollIntoView({ behavior: "smooth", block: "start" });
        const selected = tabs.querySelector<HTMLElement>('[data-active="true"]');
        if (selected) tabs.scrollTo({ left: selected.offsetLeft - (tabs.clientWidth - selected.clientWidth) / 2, behavior: "smooth" });
      }, 0);
    };
    if (demo) {
      const transferred = !taskNeedsMaster(t) && taskNeedsMaster({ ...t, stage, status });
      demoLog(t.id, `${stageMoveText(t.pipeline, t.stage, stage)}${transferred ? `. Передано мастеру: ${masterName(masters, t.assigneePhone)}` : ""}${note.trim() ? `. ${note.trim()}` : ""}`);
      setTasks((x) => x.map((y) => y.id === t.id ? { ...y, stage, status, doneAt: status === "done" ? new Date().toISOString() : null, doneNote: note.trim() || y.doneNote } : y));
      showMoved(); setOpen(null); setNote(""); return;
    }
    setBusy(true);
    const r = await move({ data: { id: t.id, stage, ...(note.trim() ? { note } : {}) } });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    showMoved(); setOpen(null); setNote(""); await load();
  };
  /** Одна запись по заявке: с датой — запланированное действие, без даты — отметка о сделанном в истории. */
  const saveEntry = async (t: BoardTask) => {
    const entry = taskEntry(note, nextAt);
    if (entry.kind === "error") { setEntryMsg({ ok: false, text: entry.error }); return; }
    const planned = entry.kind === "plan" ? { nextAction: entry.action, nextAt: entry.at } : null;
    const done = () => { setNote(""); setNextAt(""); setEntryMsg({ ok: true, text: planned ? "Запланировано" : "Записано в историю" }); if (planned) setOpen({ ...t, ...planned }); };
    if (demo) {
      if (entry.kind === "plan") setTasks((x) => x.map((y) => y.id === t.id ? { ...y, ...planned } : y));
      else { const text = `Сделано: ${entry.note}`; demoLog(t.id, text); setEvents((current) => [{ at: new Date().toISOString(), by: "Вы (предпросмотр)", text }, ...current]); }
      done(); return;
    }
    setBusy(true);
    try {
      const r = entry.kind === "plan" ? await plan({ data: { id: t.id, action: entry.action, at: entry.at } }) : await noteFn({ data: { id: t.id, note: entry.note } });
      if (!r.ok) setEntryMsg({ ok: false, text: r.error });
      else {
        done();
        if (planned) await load();
        else { const h = await history({ data: { id: t.id } }); if (h.ok) { setEvents(h.events); setKnownHistory((current) => ({ ...current, [t.id]: h.events })); } }
      }
    } catch { setEntryMsg({ ok: false, text: "Не удалось сохранить. Повторите попытку." }); }
    setBusy(false);
  };
  useEffect(() => {
    const strip = stepsRef.current;
    const current = strip?.querySelector<HTMLElement>('[data-state="current"]');
    if (strip && current) strip.scrollLeft = current.offsetLeft - strip.offsetLeft - (strip.clientWidth - current.clientWidth) / 2;
  }, [open?.id, open?.stage]);
  /** Применяет подтверждённый мастером план AI-помощника теми же действиями, что и ручные кнопки, — с записью в историю. */
  const applyAi = async (p: AiPlan, files: File[]): Promise<string | null> => {
    const at = new Date().toISOString();
    if (demo) {
      const id = p.taskId ?? String(Math.max(0, ...tasks.map((t) => Number(t.id) || 0)) + 1);
      const t = tasks.find((x) => x.id === id);
      const status = p.stage ? statusForStage(p.pipeline, p.stage) : (t?.status ?? "new");
      if (!t) setTasks((x) => [{ id, kind: "task", status, title: p.title, description: p.note || null, source: "engineer", phone: p.phone || null, name: p.clientName || null, inn: null, address: null, deadline: null, assigneePhone: initialTaskMaster(p.assigneePhone), doneNote: status === "done" ? p.note || null : null, doneAt: status === "done" ? at : null, createdAt: at, pipeline: p.pipeline, stage: p.stage || PIPELINES[p.pipeline].stages[0][0], nextAction: p.nextAction || null, nextAt: p.nextAt || null, amount: null, contactName: p.clientName || null, contactPhone: p.phone || null, companyName: null, companyInn: null }, ...x]);
      else setTasks((x) => x.map((y) => y.id === id ? { ...y, ...(p.stage ? { stage: p.stage, status, doneAt: status === "done" ? at : null } : {}), ...(p.nextAt ? { nextAction: p.nextAction, nextAt: p.nextAt } : {}), ...(p.assigneePhone ? { assigneePhone: p.assigneePhone } : {}) } : y));
      if (!t) demoLog(id, "Задача создана AI-помощником");
      if (p.stage) {
        const assigneePhone = p.assigneePhone || t?.assigneePhone || initialTaskMaster();
        const transferred = taskNeedsMaster({ pipeline: p.pipeline, stage: p.stage, status, assigneePhone });
        demoLog(id, `${stageMoveText(p.pipeline, t?.stage || PIPELINES[p.pipeline].stages[0][0], p.stage)}${transferred ? `. Передано мастеру: ${masterName(masters, assigneePhone)}` : ""}`);
      }
      if (p.note) demoLog(id, `Сделано: ${p.note}`);
      if (p.note) setAiNotes((current) => ({ ...current, [id]: p.note }));
      if (p.assigneePhone) demoLog(id, `Ответственный: ${masterName(masters, p.assigneePhone)}`);
      if (files.length) { const add = files.map((f, i) => { const url = URL.createObjectURL(f); demoFileUrls.current.push(url); return { id: `${id}-${Date.now()}-${i}`, name: f.name, mime: f.type, size: f.size, at, by: "Вы (предпросмотр)", url }; }); setDemoFiles((x) => ({ ...x, [id]: [...(x[id] ?? []), ...add] })); }
      return null;
    }
    try {
      let id = p.taskId;
      const t = id ? tasks.find((x) => x.id === id) : undefined;
      if (!id) {
        const r = await add({ data: { title: p.title, pipeline: p.pipeline, ...(p.note ? { description: p.note } : {}), ...(p.clientName ? { name: p.clientName } : {}), ...(p.phone ? { phone: p.phone } : {}), ...(p.assigneePhone ? { assigneePhone: p.assigneePhone } : {}) } });
        if (!r.ok) return r.error;
        id = r.id;
      } else {
        if (!p.stage && p.note) { const r = await noteFn({ data: { id, note: p.note } }); if (!r.ok) return r.error; }
        if (p.assigneePhone && isOwner && p.assigneePhone !== t?.assigneePhone) { const r = await assign({ data: { id, assigneePhone: p.assigneePhone } }); if (!r.ok) return r.error; }
      }
      if (p.stage) { const r = await move({ data: { id, stage: p.stage, ...(p.note ? { note: p.note } : {}) } }); if (!r.ok) return r.error; }
      if (p.nextAt) { const r = await plan({ data: { id, action: p.nextAction, at: p.nextAt } }); if (!r.ok) return r.error; }
      for (const f of files) { const fd = new FormData(); fd.set("taskId", id); fd.set("file", f); const r = await uploadFn({ data: fd }); if (!r.ok) return `${f.name}: ${r.error}`; }
      await load();
      if (p.note) setAiNotes((current) => ({ ...current, [id]: p.note }));
      return null;
    } catch { return "Не удалось сохранить. Проверьте сообщение и попробуйте ещё раз."; }
  };
  const active = activeTasks(tasks);
  const completed = completedTasks(tasks);
  const searchPool = searchHit && !tasks.some((t) => t.id === searchHit.id) ? [...tasks, searchHit] : tasks;
  const visibleTasks = query.trim() ? searchTasks(searchPool, query) : doneTab ? completed : listTab ? active : active.filter((t) => t.pipeline === pipe);
  const listTasks = doneTab ? visibleTasks : sortTasksForList(visibleTasks);
  const notifications = (me || demo)
    ? <TaskNotifications key={me || "preview"} tasks={tasks} phone={me || "preview"} owner={isOwner} masters={masters} onOpen={(task) => void openTask(task)} />
    : null;

  return (
    <section className="mk-card mk-acc-block" aria-label="Задачи мастера">
      <TaskAiAssistant tasks={tasks} masters={masters} onApply={applyAi} />
      {err && <p className="mk-cp-err" role="alert">{err}</p>}
      {demo && <p className="mk-crm-alarm">Предпросмотр: это примеры сделок. Их можно открывать и переносить по этапам, но ничего не сохраняется. Настоящие сделки — на мастеркасс.рф.</p>}
      {notifications && (notifySlot ? createPortal(notifications, notifySlot) : <div className="mt-3">{notifications}</div>)}

      <div ref={tabsRef} className="mk-crm-tabs" role="tablist" aria-label="Задачи и воронки">
        <button type="button" role="tab" aria-selected={listTab && !doneTab} className="mk-crm-tab" data-active={listTab && !doneTab} onClick={() => { setListTab(true); setDoneTab(false); }}>
          Задачи · {active.length}
        </button>
        {PIPELINE_IDS.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={!listTab && !doneTab && pipe === p} className="mk-crm-tab" data-active={!listTab && !doneTab && pipe === p} onClick={() => { setPipe(p); setListTab(false); setDoneTab(false); }}>
            {PIPELINES[p].label} · {active.filter((t) => t.pipeline === p).length}
          </button>
        ))}
        <button type="button" role="tab" aria-selected={doneTab} className="mk-crm-tab" data-active={doneTab} onClick={() => { setDoneTab(true); setListTab(false); }}>
          Завершённые · {completed.length}
        </button>
      </div>
      <div className="my-3 flex items-center gap-2"><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск заявки" placeholder="Номер заявки, клиент или тема" className="mk-input min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />{query && <Button variant="ghost" size="icon" aria-label="Сбросить поиск" onClick={() => setQuery("")}><X size={16} /></Button>}</div>

      {!listTab && !doneTab && !query.trim() ? (
        <div className="mk-crm-board">
          {PIPELINES[pipe].stages.map(([id, label], i, all) => {
            const items = visibleTasks.filter((t) => t.stage === id);
            const sum = items.reduce((a, t) => a + (t.amount ?? 0), 0);
            const last = i === all.length - 1;
            return (
              <div key={id} className="mk-crm-col">
                <div className="mk-crm-colhead">
                  <p className="mk-crm-colname text-sm font-semibold">
                    {aiRole(pipe, id) && (
                      <span className="mk-crm-ai" data-role={aiRole(pipe, id)} title={aiRole(pipe, id) === "ai" ? "Ведёт AI-помощник" : "AI-помощник вместе с человеком"} aria-label={aiRole(pipe, id) === "ai" ? "Ведёт AI-помощник" : "AI-помощник вместе с человеком"}>
                        AI{aiRole(pipe, id) === "mixed" ? "+" : ""}
                      </span>
                    )}
                    <span className="truncate">{label}</span>
                  </p>
                  <p className="text-xs opacity-70">{items.length}{sum > 0 ? ` · ${rub(sum)}` : ""}</p>
                </div>
                <div className="grid gap-2">
                  {items.slice(0, last ? 8 : 50).map((t) => {
                    const st = nextActionState(t);
                    return (
                      <button key={t.id} type="button" onClick={() => void openTask(t)} className="mk-crm-card" data-tone={taskTone(t)}>
                        <span className="mk-crm-heading"><span className="mk-crm-number">{taskNumber(t.id)}</span><span className="mk-crm-clientname">{taskClientName(t)}</span></span>
                        <TaskClientLine task={t} />
                        <TaskNarrative task={t} events={demo ? [...(demoEvents[t.id] ?? []), ...demoTaskHistory(t.id)] : knownHistory[t.id] ?? []} {...(aiNotes[t.id] ? { confirmedNote: aiNotes[t.id] } : {})} />
                        <span className="mk-crm-topic">{t.title}</span>
                        {t.amount ? <span className="block text-xs font-semibold">{rub(t.amount)}</span> : null}
                        {st !== "closed" && (
                          <span className="mk-crm-next" data-state={taskNeedsMaster(t) ? st : "ok"}>
                            <CalendarClock size={12} aria-hidden="true" />
                            {st === "missing" ? "Не запланировано" : `${t.nextAction} · ${t.nextAt ? fmtTime(t.nextAt) : ""}`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {items.length === 0 && <p className="text-xs opacity-60">Пусто</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="mk-crm-listhead" aria-hidden="true"><span>Клиент и задача</span><span>{doneTab ? "Воронка" : "Воронка и этап"}</span><span>{doneTab ? "Дата завершения" : "Когда"}</span><span>Сумма</span></div>
          <ul className="mk-crm-tasklist" aria-label={doneTab ? "Завершённые задачи" : "Все активные задачи списком"}>
            {listTasks.map((t) => {
              const st = nextActionState(t);
              return (
                <li key={t.id}>
                  <button type="button" className="mk-crm-taskrow" data-tone={taskTone(t)} onClick={() => void openTask(t)}>
                    <span className="mk-crm-taskmain">
                      <span className="mk-crm-heading"><span className="mk-crm-number">{taskNumber(t.id)}</span><span className="mk-crm-clientname">{taskClientName(t)}</span></span>
                      <TaskClientLine task={t} />
                      <TaskNarrative task={t} events={demo ? [...(demoEvents[t.id] ?? []), ...demoTaskHistory(t.id)] : knownHistory[t.id] ?? []} {...(aiNotes[t.id] ? { confirmedNote: aiNotes[t.id] } : {})} />
                      <span className="mk-crm-topic">{t.title}</span>
                      {t.status !== "done" && !t.assigneePhone && <span className="mk-crm-taskmeta">Мастер не назначен</span>}
                    </span>
                    <span className="mk-crm-taskstage">{PIPELINES[t.pipeline].label}{doneTab ? "" : ` · ${stageLabel(t)}`}</span>
                    <span className="mk-crm-next" data-state={taskNeedsMaster(t) ? st : "ok"}>
                      {doneTab ? <CheckCircle2 size={12} aria-hidden="true" /> : <CalendarClock size={12} aria-hidden="true" />}
                      <span>{doneTab ? (t.doneAt ? fmtTime(t.doneAt) : "Завершена") : st === "missing" ? "Не запланировано" : `${t.nextAction} · ${t.nextAt ? fmtTime(t.nextAt) : ""}`}</span>
                    </span>
                    <span className="mk-crm-taskamount">{t.amount !== null ? rub(t.amount) : "—"}</span>
                  </button>
                </li>
              );
            })}
            {listTasks.length === 0 && <li className="mk-crm-taskempty">{query ? "Заявка не найдена" : doneTab ? "Завершённых задач пока нет" : "Активных задач пока нет"}</li>}
          </ul>
        </>
      )}

      <button type="button" className="mk-onb-btn mt-4 inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm" onClick={() => setForm((x) => !x)}>
        {form ? <X size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}{form ? "Отмена" : "Создать задачу"}
      </button>

      {form && (
        <form onSubmit={submit} className="mt-3 grid gap-2">
          <input name="title" required minLength={3} placeholder="Что сделать (например, выезд: замена ФН)" className="mk-input rounded-lg border px-3 py-2" aria-label="Название задачи" />
          <textarea name="description" rows={3} placeholder="Подробности" className="mk-input rounded-lg border px-3 py-2" aria-label="Подробности" />
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="mk-crm-suggest sm:col-span-2">
              <input value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Найти в базе: имя, телефон, компания или ИНН" className="mk-input w-full rounded-lg border px-3 py-2" aria-label="Найти контакт или компанию" autoComplete="off" />
              {(hits.contacts.length > 0 || hits.companies.length > 0) && (
                <div className="mk-crm-drop" role="listbox" aria-label="Найдено в базе">
                  {hits.contacts.map((c) => <button key={`c${c.id}`} type="button" role="option" aria-selected={false} onClick={() => pickContact(c)}><span className="mk-crm-badge">Контакт</span>{c.name || "Без имени"}{c.phone ? ` · +${c.phone}` : ""}{c.companyName ? ` · ${c.companyName}` : ""}</button>)}
                  {hits.companies.map((c) => <button key={`o${c.id}`} type="button" role="option" aria-selected={false} onClick={() => pickCompany(c)}><span className="mk-crm-badge">Компания</span>{c.name || "Без названия"}{c.inn ? ` · ИНН ${c.inn}` : ""}</button>)}
                </div>
              )}
              {(client.contactId || client.companyId) && <p className="mt-1 text-xs opacity-70">Привязано из базы: {[client.contactId && "контакт", client.companyId && "компания"].filter(Boolean).join(" и ")}</p>}
            </div>
            <input name="name" value={client.name} onChange={(e) => setField("name", e.target.value)} placeholder="Клиент или точка" className="mk-input rounded-lg border px-3 py-2" aria-label="Клиент" />
            <input name="phone" value={client.phone} onChange={(e) => setField("phone", e.target.value)} placeholder="Телефон клиента" className="mk-input rounded-lg border px-3 py-2" aria-label="Телефон клиента" />
            <input name="inn" value={client.inn} onChange={(e) => setField("inn", e.target.value)} type="text" inputMode="numeric" maxLength={12} pattern="(?:[0-9]{10}|[0-9]{12})" title="ИНН должен содержать 10 или 12 цифр" placeholder="ИНН клиента" className="mk-input rounded-lg border px-3 py-2" aria-label="ИНН клиента" />
            <input name="address" value={client.address} onChange={(e) => setField("address", e.target.value)} placeholder="Адрес" className="mk-input rounded-lg border px-3 py-2" aria-label="Адрес" />
            <select name="assignee" defaultValue={masters[0]?.phone ?? ""} className="mk-input rounded-lg border px-3 py-2" aria-label="Ответственный мастер">
              <option value="">Ответственный не назначен</option>
              {masters.map((m) => <option key={m.phone} value={m.phone}>{m.name}</option>)}
            </select>
            <input name="deadline" type="date" className="mk-input rounded-lg border px-3 py-2" aria-label="Срок" />
            <input name="amount" type="number" min={0} inputMode="numeric" placeholder="Сумма сделки, ₽" className="mk-input rounded-lg border px-3 py-2" aria-label="Сумма сделки" />
          </div>
          <p className="text-xs opacity-70">Воронка: {PIPELINES[pipe].label}</p>
          <button type="submit" disabled={busy} className="mk-onb-btn rounded-full px-4 py-2 text-sm">Сохранить задачу</button>
        </form>
      )}

      <div className="mt-5">
        <p className="mk-cab-kicker"><History size={14} aria-hidden="true" />Выполнено в этом месяце: {month.length}</p>
        <ul className="mt-2 grid gap-1 text-sm">
          {month.map((t) => <li key={t.id}>{t.doneAt ? fmt(t.doneAt) : ""} — {t.title}{t.doneNote ? `: ${t.doneNote}` : ""}</li>)}
        </ul>
      </div>

      {open && createPortal(
        <div role="dialog" aria-label="Карточка задачи" className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4" onClick={() => setOpen(null)}>
          <div className="mk-card mk-crm-dialog max-h-[90vh] w-full max-w-lg overflow-auto bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><h3 className="mk-crm-heading"><span className="mk-crm-number">{taskNumber(open.id)}</span><span className="mk-crm-clientname text-lg">{taskClientName(open)}</span></h3></div>
              <Button variant="ghost" size="icon" type="button" aria-label="Закрыть" onClick={() => setOpen(null)}><X size={18} /></Button>
            </div>
            <TaskClientBlock task={open} onSaved={async () => {
              await load();
              const r = await find({ data: { id: open.id } });
              if (r.task) { setOpen(r.task); setSearchHit((old) => old?.id === r.task?.id ? r.task : old); }
            }} />
            <TaskNarrative task={open} events={events} {...(aiNotes[open.id] ? { confirmedNote: aiNotes[open.id] } : {})} />
            <p className="mk-crm-topic">{open.title}</p>
            <div ref={stepsRef} className="mk-crm-steps" role="group" aria-label={open.status === "done" ? "Этап заявки: выберите, чтобы вернуть в работу" : "Этап заявки"}>
              {PIPELINES[open.pipeline].stages.map(([id, label], i, all) => {
                const at = all.findIndex((x) => x[0] === open.stage);
                return <button key={id} type="button" disabled={busy || id === open.stage} aria-current={id === open.stage ? "step" : undefined} data-state={id === open.stage ? "current" : i < at ? "past" : "next"} className="mk-crm-step" onClick={() => void go(open, id)}>{label}</button>;
              })}
            </div>
            {open.status !== "done" && (
              <div className="mk-crm-plan">
                {open.nextAction && <p className="mk-crm-planned"><CalendarClock size={14} aria-hidden="true" /><span>{open.nextAction}{open.nextAt ? ` · ${fmtTime(open.nextAt)}` : ""}</span></p>}
                <textarea value={note} onChange={(e) => { setNote(e.target.value); setEntryMsg(null); }} rows={2} maxLength={2000} placeholder="Что сделано или что запланировано" className="mk-input w-full rounded-lg border px-3 py-2 text-sm" aria-label="Запись по заявке" />
                <div className="mk-crm-planrow">
                  <label className="grid gap-1 text-xs"><span className="opacity-70">Когда</span>
                    <input type="datetime-local" value={nextAt} onChange={(e) => { setNextAt(e.target.value); setEntryMsg(null); }} className="mk-input rounded-lg border px-3 py-2 text-sm" />
                  </label>
                  <button type="button" disabled={busy} className="mk-onb-btn rounded-full px-5 py-2 text-sm" onClick={() => void saveEntry(open)}>Сохранить</button>
                </div>
                {entryMsg && <p role={entryMsg.ok ? "status" : "alert"} className={entryMsg.ok ? "mt-2 text-sm font-semibold" : "mk-cp-err"}>{entryMsg.text}</p>}
              </div>
            )}
            <TaskAttachments key={open.id} taskId={open.id} demo={demo} demoFiles={demoFiles[open.id] ?? []} onDemoFiles={(files) => {
              files.forEach((f) => { if (!demoFileUrls.current.includes(f.url)) demoFileUrls.current.push(f.url); });
              setDemoFiles((current) => ({ ...current, [open.id]: files }));
            }} onChange={(text) => {
              if (demo) { demoLog(open.id, text); setEvents((current) => [{ at: new Date().toISOString(), by: "Вы (предпросмотр)", text }, ...current]); }
              else void history({ data: { id: open.id } }).then((r) => { if (r.ok) setEvents(r.events); });
            }} />
            <details className="mk-crm-details">
            <summary>Данные заявки</summary>
            <p className="mt-1 text-xs opacity-70">{PIPELINES[open.pipeline].label} · {sourceLabel(open.source)} · создана {fmtTime(open.createdAt)}</p>
            <label className="mt-3 grid gap-1 text-sm">
              <span className="opacity-70">Ответственный мастер</span>
              {isOwner ? (
                <select value={open.assigneePhone ?? ""} disabled={busy} onChange={(e) => e.target.value && void reassign(open, e.target.value)} className="mk-input rounded-lg border px-3 py-2" aria-label="Ответственный мастер">
                  <option value="" disabled>Не назначен — выберите мастера</option>
                  {masters.map((m) => <option key={m.phone} value={m.phone}>{m.name}</option>)}
                </select>
              ) : <span className="font-medium">{masterName(masters, open.assigneePhone) ?? "Не назначен"}</span>}
            </label>
            <dl className="mt-3 grid gap-1 text-sm">
              {open.deadline && <div><dt className="inline opacity-70">Срок: </dt><dd className="inline">{fmt(open.deadline)}</dd></div>}
              {open.doneNote && <div><dt className="inline opacity-70">Итог: </dt><dd className="inline">{open.doneNote}</dd></div>}
            </dl>
            </details>
            <details className="mk-crm-history" open>
              <summary>История заявки</summary>
              <ul aria-label="История заявки">
                {events.map((e, i) => <li key={i}><span className="mk-crm-history-meta">{fmtTime(e.at)}{e.by ? ` · ${e.by}` : ""}</span><p>{e.text}</p></li>)}
                {events.length === 0 && <li className="mk-crm-history-meta">Пока без изменений</li>}
              </ul>
            </details>
          </div>
        </div>, document.body
      )}
    </section>
  );
}
