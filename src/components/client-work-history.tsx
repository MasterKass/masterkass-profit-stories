import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { myClientWork } from "@/lib/client-work.functions";
import type { ClientWork } from "@/lib/client-work";
import { taskNumber } from "@/lib/task-board";

const date = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function ClientWorkHistory() {
  const load = useServerFn(myClientWork);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["my-client-work"], queryFn: () => load(), refetchInterval: 30_000, refetchOnWindowFocus: true });
  const [open, setOpen] = useState<ClientWork | null>(null);
  const works = data?.ok ? data.works : [];
  const active = works.filter((w) => w.status !== "done");
  const done = works.filter((w) => w.status === "done");
  const ready = data?.ok === true;
  return (
    <section className="mk-client-work" aria-label="История обращений">
      <h2 className="mb-4 text-xl font-semibold">История обращений</h2>
      {isPending ? <p className="mk-cab-muted">Загружаем работы…</p> : !ready ? <div role="status"><p className="mk-cab-muted">{isError ? "Не удалось загрузить работы." : data?.error}</p><Button variant="ghost" onClick={() => void refetch()}>Обновить</Button></div> : <>
        {active.length > 0 && <div className="mb-6"><h2 className="mk-cab-kicker">Сейчас в работе</h2><ul className="mk-client-work-list">{active.map((w) => <li key={w.id}><Button variant="ghost" className="mk-client-work-item" onClick={() => setOpen(w)}><span className="font-medium">{w.title}</span>{w.stage !== "Входящий лид" && <span className="mk-cab-muted">{w.stage}</span>}{w.master && <span className="mk-cab-muted">Мастер: {w.master}</span>}{w.nextAction && <span>{w.nextAction}{w.nextAt ? ` · ${date(w.nextAt)}` : ""}</span>}</Button></li>)}</ul></div>}
        <h2 className="mk-cab-kicker">Что сделано</h2>
        {done.length ? <ul className="mk-client-work-list">{done.map((w) => <li key={w.id}><Button variant="ghost" className="mk-client-work-item" onClick={() => setOpen(w)}>{w.doneAt && <span className="mk-cab-muted">{date(w.doneAt)}</span>}<span className="font-medium">{w.result || w.title}</span></Button></li>)}</ul> : <p className="mk-cab-muted">Завершённых обращений пока нет.</p>}
      </>}
      <Dialog.Root open={open !== null} onOpenChange={(value) => { if (!value) setOpen(null); }}><Dialog.Portal><Dialog.Overlay className="mk-client-work-dialog" />{open && <Dialog.Content aria-describedby={undefined} className="mk-client-work-detail"><div className="flex items-start justify-between gap-3"><div><p className="mk-cab-muted text-xs">Заявка № {taskNumber(open.id)}</p><Dialog.Title className="text-lg font-semibold">{open.title}</Dialog.Title></div><Button variant="ghost" size="icon" aria-label="Закрыть заявку" onClick={() => setOpen(null)}><X /></Button></div>{open.stage !== "Входящий лид" && <p className="mt-3">{open.stage}</p>}{open.master && <p className="mk-cab-muted">Мастер: {open.master}</p>}{open.result && <div className="mt-4"><p className="mk-cab-kicker">Что сделано</p><p className="whitespace-pre-line">{open.result}</p></div>}{open.doneAt && <p className="mk-cab-muted mt-2">{date(open.doneAt)}</p>}{open.nextAction && <p className="mt-3">{open.nextAction}{open.nextAt ? ` · ${date(open.nextAt)}` : ""}</p>}</Dialog.Content>}</Dialog.Portal></Dialog.Root>
    </section>
  );
}