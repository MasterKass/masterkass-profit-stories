import { Phone } from "lucide-react";
import { taskClientInfo, taskClientLine, type BoardTask } from "@/lib/task-board";

/** Контакт и телефон клиента прямо на карточке доски и в строке списка. */
export function TaskClientLine({ task }: { task: BoardTask }) {
  const line = taskClientLine(task);
  return line ? <span className="mk-crm-clientline">{line}</span> : null;
}

/** Всегда открытый блок клиента в окне задачи: реквизиты, контакт, звонок и кассы зарегистрированного клиента. */
export function TaskClientBlock({ task }: { task: BoardTask }) {
  const c = taskClientInfo(task);
  const empty = !c.company && !c.contact && !c.phone && !c.address;
  return (
    <section className="mk-crm-client" aria-label="Клиент">
      <p className="mk-crm-client-head">
        <span>Клиент{c.number ? ` № ${c.number}` : ""}</span>
        {c.number && <span className="mk-crm-badge">Зарегистрирован</span>}
      </p>
      {c.tel && <a href={`tel:${c.tel}`} className="mk-crm-callbtn"><Phone size={18} aria-hidden="true" />Позвонить · {c.phone}</a>}
      {empty ? <p className="text-sm opacity-70">Данные клиента в задаче не указаны.</p> : (
        <dl>
          {c.company && <div><dt>Компания</dt><dd>{c.company}</dd></div>}
          {c.inn && <div><dt>ИНН</dt><dd>{c.inn}</dd></div>}
          {c.contact && <div><dt>Контакт</dt><dd>{c.contact}</dd></div>}
          {c.phone && !c.tel && <div><dt>Телефон</dt><dd>{c.phone}</dd></div>}
          {c.address && <div><dt>Адрес</dt><dd>{c.address}</dd></div>}
          {c.registers.length > 0 && <div><dt>Кассы</dt><dd>{c.registers.map((r) => [r.model, r.serial && `№ ${r.serial}`, r.place].filter(Boolean).join(", ")).join(" · ")}</dd></div>}
        </dl>
      )}
    </section>
  );
}
