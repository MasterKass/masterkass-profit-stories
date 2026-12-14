import { useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Building2, ChevronDown, Copy, Phone, Search } from "lucide-react";
import { clientCardsOptions } from "@/lib/client-cards.query";
import { clientNumber, serviceLabel } from "@/lib/client-cards";
import { CrmDirectory } from "./crm-directory";

const fmt = (p: string) => (p.length === 11 ? `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}` : p);

/** База клиентов: карточки, которые клиенты заполнили сами. */
export function ClientCardsList() {
  const route = getRouteApi("/engineer");
  const q = route.useSearch().clientSearch ?? "";
  const navigate = route.useNavigate();
  const { data: result } = useSuspenseQuery(clientCardsOptions(q.slice(0, 200)));
  const cards = result.ok ? result.cards : [];
  const err = result.ok ? null : result.error;
  const [open, setOpen] = useState<string | null>(null);
  const [share, setShare] = useState("");
  const [shareError, setShareError] = useState(false);
  const copyLink = async () => {
    const url = new URL("/client-register", window.location.origin).href;
    try { await navigator.clipboard.writeText(url); setShare("Ссылка скопирована — отправьте её клиенту."); setShareError(false); }
    catch { setShare(url); setShareError(true); }
  };

  return (
    <section className="mk-card mk-acc-block" aria-label="Клиенты">
      <p className="mk-cab-kicker"><Building2 size={14} aria-hidden="true" />Клиенты · {cards.length}</p>
      <p className="mb-3 text-sm opacity-70">Клиент сам заполняет анкету со своего телефона и подтверждает согласие на обработку персональных данных.</p>
      <button type="button" className="mk-onb-btn mb-3 gap-2 px-4" onClick={copyLink}><Copy size={16} aria-hidden="true" />Скопировать ссылку для клиента</button>
      {share && <p role="status" className="mb-3 break-all text-sm">{shareError ? `Не удалось скопировать автоматически. Скопируйте ссылку: ${share}` : share}</p>}
      <label className="mk-crm-search"><Search size={14} aria-hidden="true" />
        <input aria-label="Поиск клиентов" placeholder="Название, имя, телефон или № клиента" maxLength={200} value={q}
          onChange={(e) => { const value = e.target.value; void navigate({ search: value ? { clientSearch: value } : {}, replace: true, resetScroll: false }); }} />
      </label>
      {err && <p className="mk-cp-err" role="alert">{err}</p>}
      <ul className="mk-crm-list">
        {cards.map((c) => (
          <li key={c.id} className="border-b border-border py-2 last:border-0">
            <button type="button" className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-left" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
              <span className="min-w-0">
                <span className="block truncate font-medium">№ {clientNumber(c.id)} · {c.companyName}</span>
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
        {!err && cards.length === 0 && <li className="text-sm opacity-70">{q ? "Клиенты не найдены." : "Пока пусто: карточки появятся, когда клиенты заполнят анкету."}</li>}
      </ul>
      {cards.length === 300 && <p className="text-sm opacity-70">Показаны первые 300 клиентов. Уточните поиск.</p>}
      <details className="mt-4">
        <summary className="cursor-pointer text-sm">Ранее внесённые контакты и компании</summary>
        <p className="my-2 text-sm opacity-70">Существующие записи CRM. Их наличие не подтверждает самостоятельную регистрацию или согласие клиента.</p>
        <CrmDirectory />
      </details>
    </section>
  );
}
