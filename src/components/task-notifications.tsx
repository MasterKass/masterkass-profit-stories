import { useEffect, useState } from "react";
import { Bell, CheckCheck, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { masterName, type BoardTask, type Master } from "@/lib/task-board";
import { taskNotices } from "@/lib/task-notifications";
import { CrmPushSettings } from "@/components/crm-push-settings";

export function TaskNotifications({ tasks, phone, owner, masters, onOpen }: {
  tasks: BoardTask[]; phone: string; owner: boolean; masters: Master[]; onOpen: (task: BoardTask) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const storageKey = `mk-crm-notices:${phone}`;
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      setRead(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : []);
    } catch { setRead([]); }
    setReady(true);
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, [storageKey]);
  const notices = taskNotices(tasks, phone, owner, now);
  const unread = notices.filter((n) => !read.includes(n.id));
  const mark = (ids: string[]) => {
    const next = [...new Set([...read, ...ids])].slice(-2000);
    setRead(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Storage can be unavailable. */ }
  };
  return (
    <div className="mt-3 border-b border-border pb-3">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" aria-label={`Уведомления${ready ? `: ${unread.length} непрочитанных` : ""}`} aria-expanded={expanded} onClick={() => setExpanded((x) => !x)}>
          <Bell aria-hidden="true" />Уведомления
          {ready && unread.length > 0 && <span className="rounded-full bg-destructive px-2 text-xs text-destructive-foreground" aria-live="polite">{unread.length}</span>}
        </Button>
        {expanded && <Button variant="ghost" size="icon" aria-label="Свернуть уведомления" title="Свернуть уведомления" onClick={() => setExpanded(false)}><X /></Button>}
      </div>
      {expanded && <div className="mt-2">
        <CrmPushSettings />
        {unread.length > 0 && <Button variant="outline" size="sm" onClick={() => mark(notices.map((n) => n.id))}><CheckCheck />Прочитать все</Button>}
        <ul className="mt-2 max-h-80 overflow-y-auto" aria-label="Уведомления мастеру">
          {notices.map((notice) => {
            const task = tasks.find((t) => t.id === notice.taskId);
            if (!task) return null;
            return <li key={notice.id} className="border-b border-border last:border-0">
              <Button variant="ghost" className="h-auto w-full justify-start whitespace-normal py-3 text-left" onClick={() => { mark([notice.id]); onOpen(task); }}>
                {notice.kind === "overdue" ? <Clock className="text-destructive" /> : <Bell />}
                <span className="min-w-0 flex-1 break-words">
                  <span className="block text-xs text-muted-foreground">{notice.kind === "overdue" ? "Просрочен следующий шаг" : "Назначена задача"}{read.includes(notice.id) ? " · прочитано" : " · новое"}</span>
                  <span className="block">{task.title}</span>
                  <span className="block text-xs text-muted-foreground">{masterName(masters, task.assigneePhone)}{notice.kind === "overdue" ? ` · ${task.nextAction}` : ""}</span>
                  <span className="block text-xs text-muted-foreground">{new Date(notice.at).toLocaleString("ru-RU")}</span>
                </span>
              </Button>
            </li>;
          })}
          {notices.length === 0 && <li className="py-3 text-sm text-muted-foreground">Уведомлений пока нет</li>}
        </ul>
      </div>}
    </div>
  );
}