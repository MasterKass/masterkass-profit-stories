import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Building2, ChevronDown, Phone } from "lucide-react";
import { clientCards } from "@/lib/client-cards.functions";
import { serviceLabel, type ClientCard } from "@/lib/client-cards";

const fmt = (p: string) => (p.length === 11 ? `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}` : p);

/** База клиентов: карточки, которые клиенты заполнили сами. */
export function ClientCardsList() {
  const load = useServerFn(clientCards);
  const [cards, setCards] = useState<ClientCard[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { load().then((r) => (r.ok ? setCards(r.cards) : setErr(r.error))).catch(() => setErr("Нет связи с сервером.")); }, []);

  return (
    <section className="mk-card mk-acc-block" aria-label="База клиентов">
      <p className="mk-cab-kicker"><Building2 size={14} aria-hidden="true" />База клиентов · {cards.length}</p>
      {err && <p className="mk-cp-err" role="alert">{err}</p>}
      <ul className="mk-crm-list">
        {cards.map((c) => (
          <li key={c.id} className="border-b border-border py-2 last:border-0">
            <button type="button" className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-left" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
              <span className="min-w-0">
                <span className="block truncate font-medium">{c.companyName}</span>
                <span className="block truncate text-xs opacity-70">{c.contactName} · {fmt(c.phone)} · касс: {c.registers.length}</span>
              </span>
              <ChevronDown size={16} aria-hidden="true" className={open === c.id ? "rotate-180" : ""} />
            </button>
            {open === c.id && (
              <div className="mt-2 grid gap-2 text-sm">
                <p><b>Компания:</b> {[c.companyName, c.inn && `ИНН ${c.inn}`, c.address].filter(Boolean).join(" · ")}</p>
                <p><b>Контакт:</b> {[c.contactName, fmt(c.phone), c.email].filter(Boolean).join(" · ")} <a href={`tel:+${c.phone}`} className="mk-crm-call"><Phone size={12} aria-hidden="true" />Позвонить</a></p>
                <div><b>Кассы:</b>
                  <ul className="ml-4 list-disc">{c.registers.map((r, i) => <li key={i}>{[r.model, r.serial && `№ ${r.serial}`, r.place].filter(Boolean).join(" · ")}</li>)}</ul>
                </div>
                <p><b>Сервисы:</b> {c.services.length ? c.services.map(serviceLabel).join(", ") : "не отмечены"}</p>
                {c.note && <p><b>Комментарий:</b> {c.note}</p>}
                <p className="text-xs opacity-60">Добавлена {new Date(c.createdAt).toLocaleString("ru-RU")}</p>
              </div>
            )}
          </li>
        ))}
        {!err && cards.length === 0 && <li className="text-sm opacity-70">Пока пусто: карточки появятся, когда клиенты заполнят анкету.</li>}
      </ul>
    </section>
  );
}
