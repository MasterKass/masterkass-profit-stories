import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardList, History, Plus, X } from "lucide-react";
import { addMyTask, moveTask, myTasks } from "@/lib/task-board.functions";
import { doneThisMonth, sourceLabel, STATUS_LABEL, type BoardTask, type TaskStatus } from "@/lib/task-board";

const COLS: TaskStatus[] = ["new", "in_progress", "done"];
const fmt = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

/** Доска задач мастера: заявки с сайта и служебные задачи из очереди mk_tasks плюс собственные задачи. */
export function TaskBoard() {
  const list = useServerFn(myTasks);
  const add = useServerFn(addMyTask);
  const move = useServerFn(moveTask);
  const [tasks, setTasks] = useState<BoardTask[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<BoardTask | null>(null);
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = async () => {
    const r = await list();
    if (r.ok) { setTasks(r.tasks); setErr(null); } else setErr(r.error);
  };
  useEffect(() => { void load(); }, []);

  const month = useMemo(() => doneThisMonth(tasks), [tasks]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim() || undefined;
    setBusy(true);
    try {
      const r = await add({ data: { title: v("title") ?? "", description: v("description"), name: v("name"), inn: v("inn"), phone: v("phone"), address: v("address"), deadline: v("deadline") } });
      if (r.ok) { setForm(false); await load(); } else setErr(r.error);
    } catch { setErr("Проверьте поля: название задачи — от 3 символов, ИНН — 10 или 12 цифр либо пустое поле."); }
    setBusy(false);
  };

  const go = async (t: BoardTask, to: TaskStatus) => {
    setBusy(true);
    const r = await move({ data: { id: t.id, to, note: to === "done" ? note : undefined } });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setOpen(null); setNote(""); await load();
  };

  return (
    <section className="mk-card mk-acc-block" aria-label="Задачи мастера">
      <div className="flex items-center justify-between gap-3">
        <p className="mk-cab-kicker"><ClipboardList size={14} aria-hidden="true" />Задачи</p>
        <button type="button" className="mk-onb-btn inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm" onClick={() => setForm((x) => !x)}>
          {form ? <X size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}{form ? "Отмена" : "Создать задачу"}
        </button>
      </div>
      {err && <p className="mk-cp-err" role="alert">{err}</p>}

      {form && (
        <form onSubmit={submit} className="mt-3 grid gap-2">
          <input name="title" required minLength={3} placeholder="Что сделать (например, выезд: замена ФН)" className="mk-input rounded-lg border px-3 py-2" aria-label="Название задачи" />
          <textarea name="description" rows={3} placeholder="Подробности" className="mk-input rounded-lg border px-3 py-2" aria-label="Подробности" />
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="name" placeholder="Клиент или точка" className="mk-input rounded-lg border px-3 py-2" aria-label="Клиент" />
            <input name="phone" placeholder="Телефон клиента" className="mk-input rounded-lg border px-3 py-2" aria-label="Телефон клиента" />
            <input name="inn" type="text" inputMode="numeric" maxLength={12} pattern="(?:[0-9]{10}|[0-9]{12})" title="ИНН должен содержать 10 или 12 цифр" placeholder="ИНН клиента" className="mk-input rounded-lg border px-3 py-2" aria-label="ИНН клиента" />
            <input name="address" placeholder="Адрес" className="mk-input rounded-lg border px-3 py-2" aria-label="Адрес" />
            <input name="deadline" type="date" className="mk-input rounded-lg border px-3 py-2" aria-label="Срок" />
          </div>
          <button type="submit" disabled={busy} className="mk-onb-btn rounded-full px-4 py-2 text-sm">Сохранить задачу</button>
        </form>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {COLS.map((c) => {
          const items = tasks.filter((t) => t.status === c);
          return (
            <div key={c} className="min-w-0">
              <p className="mb-2 text-sm font-semibold">{STATUS_LABEL[c]} · {items.length}</p>
              <div className="grid gap-2">
                {items.slice(0, c === "done" ? 8 : 50).map((t) => (
                  <button key={t.id} type="button" onClick={() => setOpen(t)} className="rounded-xl border px-3 py-2 text-left text-sm">
                    <span className="block truncate font-medium">{t.title}</span>
                    <span className="block text-xs opacity-70">{sourceLabel(t.source)} · {fmt(t.createdAt)}{t.deadline ? ` · до ${fmt(t.deadline)}` : ""}</span>
                  </button>
                ))}
                {items.length === 0 && <p className="text-xs opacity-60">Пусто</p>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5">
        <p className="mk-cab-kicker"><History size={14} aria-hidden="true" />Выполнено в этом месяце: {month.length}</p>
        <ul className="mt-2 grid gap-1 text-sm">
          {month.map((t) => <li key={t.id}>{t.doneAt ? fmt(t.doneAt) : ""} — {t.title}{t.doneNote ? `: ${t.doneNote}` : ""}</li>)}
        </ul>
      </div>

      {open && (
        <div role="dialog" aria-label="Карточка задачи" className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setOpen(null)}>
          <div className="mk-card max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-semibold">{open.title}</h3>
              <button type="button" aria-label="Закрыть" onClick={() => setOpen(null)}><X size={18} /></button>
            </div>
            <p className="mt-1 text-xs opacity-70">{STATUS_LABEL[open.status as TaskStatus] ?? open.status} · {sourceLabel(open.source)} · создана {fmt(open.createdAt)}</p>
            {open.description && <p className="mt-3 whitespace-pre-line text-sm">{open.description}</p>}
            <dl className="mt-3 grid gap-1 text-sm">
              {open.name && <div><dt className="inline opacity-70">Клиент: </dt><dd className="inline">{open.name}</dd></div>}
              {open.inn && <div><dt className="inline opacity-70">ИНН: </dt><dd className="inline">{open.inn}</dd></div>}
              {open.phone && <div><dt className="inline opacity-70">Телефон: </dt><dd className="inline"><a href={`tel:${open.phone}`}>{open.phone}</a></dd></div>}
              {open.address && <div><dt className="inline opacity-70">Адрес: </dt><dd className="inline">{open.address}</dd></div>}
              {open.deadline && <div><dt className="inline opacity-70">Срок: </dt><dd className="inline">{fmt(open.deadline)}</dd></div>}
              {open.doneNote && <div><dt className="inline opacity-70">Что сделано: </dt><dd className="inline">{open.doneNote}</dd></div>}
            </dl>
            {open.status !== "done" && (
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Что сделано (для истории работ)" className="mk-input mt-3 w-full rounded-lg border px-3 py-2 text-sm" aria-label="Что сделано" />
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {open.status === "new" && <button type="button" disabled={busy} className="mk-onb-btn rounded-full px-4 py-2 text-sm" onClick={() => go(open, "in_progress")}>Взять в работу</button>}
              {open.status !== "done" && <button type="button" disabled={busy} className="mk-onb-btn rounded-full px-4 py-2 text-sm" onClick={() => go(open, "done")}>Выполнена</button>}
              {open.status === "done" && <button type="button" disabled={busy} className="rounded-full border px-4 py-2 text-sm" onClick={() => go(open, "in_progress")}>Вернуть в работу</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
