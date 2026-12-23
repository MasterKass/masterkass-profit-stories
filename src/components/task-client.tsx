import { useState } from "react";
import { ClientCardDialog } from "./client-card-dialog";
import { contactPhoneKey } from "@/lib/task-board";
import { Phone } from "lucide-react";
import { taskClientInfo, taskClientLine, type BoardTask } from "@/lib/task-board";

/** Контакт и телефон клиента прямо на карточке доски и в строке списка. */
export function TaskClientLine({ task }: { task: BoardTask }) {
  const line = taskClientLine(task);
  return line ? <span className="mk-crm-clientline">{line}</span> : null;
}

/** Короткий клиент в заявке: реквизиты доступны только в отдельной карточке. */
export function TaskClientBlock({ task, onSaved }: { task: BoardTask; onSaved?: (() => Promise<void> | void) | undefined }) {
  const [section, setSection] = useState<"contact" | "company" | null>(null);
  const phone = contactPhoneKey(task.contactPhone ?? task.phone);
  const c = taskClientInfo(task);
  const empty = !c.company && !c.contact && !c.phone;
  return (
    <section className="mk-crm-client" aria-label="Клиент">
      <p className="mk-crm-client-head">
        <span>Клиент{c.number ? ` № ${c.number}` : ""}</span>
        {c.number && <span className="mk-crm-badge">Зарегистрирован</span>}
      </p>
      {c.tel && <a href={`tel:${c.tel}`} className="mk-crm-callbtn"><Phone size={18} aria-hidden="true" />Позвонить · {c.phone}</a>}
      {empty ? <p className="text-sm opacity-70">Данные клиента в задаче не указаны.</p> : (
        <dl>
          <div><dt>Компания</dt><dd><button type="button" className="mk-client-link" onClick={() => setSection("company")}>{c.company || "Указать компанию"}</button></dd></div>
          <div><dt>Контакт</dt><dd><button type="button" className="mk-client-link" onClick={() => setSection("contact")}>{c.contact || "Открыть контакт"}</button></dd></div>
          {c.phone && !c.tel && <div><dt>Телефон</dt><dd>{c.phone}</dd></div>}
          {c.registers.length > 0 && <div><dt>Кассы</dt><dd>{[...new Set(c.registers.map((r) => r.model))].join(" · ")}</dd></div>}
        </dl>
      )}
      {section && <ClientCardDialog id={c.number ?? undefined} phone={phone ?? undefined} section={section} onClose={() => setSection(null)} onSaved={onSaved} />}
    </section>
  );
}
