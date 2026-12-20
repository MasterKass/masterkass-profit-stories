import { useEffect, useMemo, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Check, CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { completeCalendarEvent, addCalendarEvent, calendarEvents, calendarTaskEvents, deleteCalendarEvent, updateCalendarEvent } from "@/lib/calendar.functions";
import { calendarDayStates, pendingEventCount, dayKey, eventSchema, monthGrid, sortEvents, type CalendarEvent } from "@/lib/calendar";
import type { TaskCalendarEvent } from "@/lib/calendar-tasks";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const noon = (day: string) => new Date(`${day}T12:00:00`);
const monthTitle = (y: number, m: number) => {
  const t = new Date(y, m, 1, 12).toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(" г.", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const dayTitle = (day: string) => noon(day).toLocaleDateString("ru-RU", { day: "numeric", month: "long", weekday: "long" });

type Draft = { id: string | null; day: string; time: string; title: string; note: string };

/** Личный календарь кабинета: кнопка в правом верхнем углу и шторка справа. */
export function EventCalendar() {
  const [open, setOpen] = useState(false);
  // Сегодняшний день известен только в браузере: на сервере другой часовой пояс.
  const [today, setToday] = useState<string | null>(null);
  const [timeZone, setTimeZone] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const now = new Date();
    setToday(dayKey(now));
    setSelected(dayKey(now));
    setCursor({ y: now.getFullYear(), m: now.getMonth() });
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const refreshDay = () => setToday(dayKey(new Date()));
    const timer = setInterval(refreshDay, 30_000);
    return () => clearInterval(timer);
  }, []);

  const load = useServerFn(calendarEvents);
  const loadTasks = useServerFn(calendarTaskEvents);
  const add = useServerFn(addCalendarEvent);
  const update = useServerFn(updateCalendarEvent);
  const remove = useServerFn(deleteCalendarEvent);
  const complete = useServerFn(completeCalendarEvent);
  const qc = useQueryClient();

  const grid = useMemo(() => (cursor ? monthGrid(cursor.y, cursor.m) : []), [cursor]);
  const from = grid[0];
  const to = grid.at(-1);

  const todayQuery = useQuery({
    queryKey: ["calendar", today, today],
    queryFn: () => load({ data: { from: today, to: today } }),
    enabled: !!today,
  });
  const monthQuery = useQuery({
    queryKey: ["calendar", from, to],
    queryFn: () => load({ data: { from, to } }),
    enabled: open && !!from && !!to,
  });
  const todayTasks = useQuery({
    queryKey: ["calendar-tasks", today, today, timeZone],
    queryFn: () => loadTasks({ data: { from: today!, to: today!, timeZone: timeZone! } }),
    enabled: !!today && !!timeZone,
    refetchInterval: 30_000,
  });
  const monthTasks = useQuery({
    queryKey: ["calendar-tasks", from, to, timeZone],
    queryFn: () => loadTasks({ data: { from: from!, to: to!, timeZone: timeZone! } }),
    enabled: open && !!from && !!to && !!timeZone,
    refetchInterval: 30_000,
  });

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const event = { day: d.day, time: d.time || null, title: d.title, note: d.note };
      if (!d.id) { await add({ data: event }); return; }
      const res = await update({ data: { ...event, id: d.id } });
      if (!res.ok) throw new Error("Событие не найдено");
    },
    onSuccess: async (_r, d) => {
      await qc.invalidateQueries({ queryKey: ["calendar"] });
      const date = noon(d.day);
      setSelected(d.day);
      setCursor({ y: date.getFullYear(), m: date.getMonth() });
      setDraft(null);
    },
    onError: () => setFormError("Не удалось сохранить событие. Попробуйте ещё раз."),
  });
  const del = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar"] }),
  });

  const completion = useMutation({
    mutationFn: async (e: CalendarEvent) => {
      const res = await complete({ data: { id: e.id, completed: !e.completed } });
      if (!res.ok) throw new Error("Событие не найдено");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar"] }),
  });

  const events = sortEvents<CalendarEvent | TaskCalendarEvent>([...(monthQuery.data ?? []), ...(monthTasks.data ?? [])]);
  const dayStates = calendarDayStates(events);
  const dayEvents = events.filter((e) => e.day === selected);
  const todayCount = pendingEventCount([...(todayQuery.data ?? []), ...(todayTasks.data ?? [])]);

  const shift = (step: number) => setCursor((c) => (c ? { y: c.y + Math.floor((c.m + step) / 12), m: (((c.m + step) % 12) + 12) % 12 } : c));
  const goToday = () => {
    if (!today) return;
    const d = noon(today);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(today);
  };
  const pick = (day: string) => {
    setSelected(day);
    const d = noon(day);
    if (cursor && d.getMonth() !== cursor.m) setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const startAdd = () => { setFormError(""); setDraft({ id: null, day: selected ?? today ?? "", time: "", title: "", note: "" }); };
  const startEdit = (e: CalendarEvent) => { setFormError(""); setDraft({ id: e.id, day: e.day, time: e.time ?? "", title: e.title, note: e.note ?? "" }); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const parsed = eventSchema.safeParse({ day: draft.day, time: draft.time || null, title: draft.title, note: draft.note });
    if (!parsed.success) { setFormError(parsed.error.issues[0]?.message ?? "Проверьте поля"); return; }
    setFormError("");
    save.mutate(draft);
  };

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { setOpen(v); if (!v) setDraft(null); }}>
      <Dialog.Trigger asChild>
        <button type="button" className="mk-veil-login mk-cal-trigger" aria-label={todayCount ? `Календарь, событий сегодня: ${todayCount}` : "Календарь"}>
          <CalendarDays aria-hidden="true" />
          {todayCount > 0 && <span className="mk-cal-badge" aria-hidden="true">{todayCount}</span>}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="mk-cal-overlay" />
        <Dialog.Content className="mk-cal-sheet" aria-describedby={undefined}>
          <header className="mk-cal-head">
            <Dialog.Title className="mk-cal-title">Календарь</Dialog.Title>
            <Dialog.Close className="mk-cal-icon" aria-label="Закрыть календарь"><X size={20} aria-hidden="true" /></Dialog.Close>
          </header>

          {cursor && (
            <>
              <div className="mk-cal-nav">
                <button type="button" className="mk-cal-icon" onClick={() => shift(-1)} aria-label="Предыдущий месяц"><ChevronLeft size={20} aria-hidden="true" /></button>
                <p className="mk-cal-month" aria-live="polite">{monthTitle(cursor.y, cursor.m)}</p>
                <button type="button" className="mk-cal-icon" onClick={() => shift(1)} aria-label="Следующий месяц"><ChevronRight size={20} aria-hidden="true" /></button>
                <button type="button" className="mk-cal-today" onClick={goToday}>Сегодня</button>
              </div>

              <div className="mk-cal-grid" role="group" aria-label="Дни месяца">
                {WEEKDAYS.map((w) => <span key={w} className="mk-cal-wd" aria-hidden="true">{w}</span>)}
                {grid.map((day) => {
                  const d = noon(day);
                  const state = dayStates.get(day);
                  return (
                    <button key={day} type="button" className="mk-cal-day" onClick={() => pick(day)}
                      aria-pressed={day === selected} aria-current={day === today ? "date" : undefined}
                      data-outside={d.getMonth() !== cursor.m || undefined}
                      data-event-state={state}
                      aria-label={`${dayTitle(day)}${state === "pending" ? ", есть невыполненные события" : state === "completed" ? ", все события выполнены" : ""}`}>
                      {d.getDate()}
                      {state && <i aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {selected && (
            <section className="mk-cal-daybox" aria-label="События выбранного дня">
              <div className="mk-cal-dayhead">
                <h3>{dayTitle(selected)}</h3>
                {!draft && <button type="button" className="mk-cal-add" onClick={startAdd}><Plus size={16} aria-hidden="true" />Добавить событие</button>}
              </div>

              {draft && (
                <form className="mk-support-form mk-cal-form" onSubmit={submit} noValidate>
                  <label className="mk-field"><span className="mk-field-label">Название</span>
                    <input value={draft.title} onChange={(e) => { setFormError(""); setDraft({ ...draft, title: e.target.value }); }} maxLength={200} autoFocus placeholder="Например, встреча с поставщиком" /></label>
                  <div className="mk-cal-row">
                    <label className="mk-field"><span className="mk-field-label">Дата</span>
                      <input type="date" value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} /></label>
                    <label className="mk-field"><span className="mk-field-label">Время (необязательно)</span>
                      <input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} /></label>
                  </div>
                  <label className="mk-field"><span className="mk-field-label">Описание</span>
                    <textarea rows={3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} maxLength={2000} /></label>
                  {formError && <p className="mk-field-error" role="alert">{formError}</p>}
                  <div className="mk-cal-actions">
                    <button type="submit" className="mk-cal-save" disabled={save.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить"}</button>
                    <button type="button" className="mk-cal-cancel" onClick={() => setDraft(null)}>Отмена</button>
                  </div>
                </form>
              )}

              {monthQuery.isError && <p className="mk-field-error" role="alert">Не удалось загрузить события. Закройте календарь и откройте снова.</p>}
              {monthTasks.isError && <p className="mk-field-error" role="alert">Не удалось загрузить заявки. Личные события показаны отдельно. Закройте календарь и откройте снова.</p>}
              {monthQuery.isPending && <p className="mk-cal-empty">Загружаем события…</p>}
              {monthQuery.isSuccess && monthTasks.isSuccess && dayEvents.length === 0 && !draft && <p className="mk-cal-empty">На этот день событий нет.</p>}
              {completion.isError && <p className="mk-field-error" role="alert">Не удалось изменить отметку. Попробуйте ещё раз.</p>}
              {del.isError && <p className="mk-field-error" role="alert">Не удалось удалить событие. Попробуйте ещё раз.</p>}
              <ul className="mk-cal-list">
                {dayEvents.filter((e) => e.id !== draft?.id).map((e) => (
                  <li key={e.id} data-completed={e.completed || undefined}>
                    {"taskId" in e ? <>
                      <CalendarDays size={18} className="mk-cal-check" aria-hidden="true" />
                      <span className="mk-cal-time">{e.time ?? "Весь день"}</span>
                      <div className="mk-cal-body">
                        <p className="mk-cal-name">{e.title}</p>
                        {e.note && <p className="mk-cal-note">{e.note}</p>}
                        <Link to="/engineer" search={{ task: e.taskId }} className="mk-home-text-link" onClick={() => setOpen(false)}>Открыть заявку</Link>
                      </div>
                    </> : <>
                    <button type="button" className="mk-cal-check" role="checkbox" aria-checked={e.completed}
                      aria-label={`${e.completed ? "Вернуть в активные" : "Отметить выполненным"} «${e.title}»`}
                      disabled={completion.isPending} onClick={() => completion.mutate(e)}>
                      {e.completed && <Check size={15} aria-hidden="true" />}
                    </button>
                    <span className="mk-cal-time">{e.time ?? "Весь день"}</span>
                    <div className="mk-cal-body">
                      <p className="mk-cal-name">{e.title}</p>
                      {e.note && <p className="mk-cal-note">{e.note}</p>}
                    </div>
                    <button type="button" className="mk-cal-icon" onClick={() => startEdit(e)} aria-label={`Изменить «${e.title}»`}><Pencil size={16} aria-hidden="true" /></button>
                    <button type="button" className="mk-cal-icon" disabled={del.isPending}
                      onClick={() => { if (window.confirm(`Удалить событие «${e.title}»?`)) del.mutate(e.id); }} aria-label={`Удалить «${e.title}»`}><Trash2 size={16} aria-hidden="true" /></button>
                    </>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
