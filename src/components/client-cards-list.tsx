import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { clientInvitation } from "@/lib/client-referral.functions";
import { useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Building2, ChevronDown, Copy, Phone, Search, Share2 } from "lucide-react";
import { clientCardsOptions } from "@/lib/client-cards.query";
import { cashDeviceLabel, clientCardTitle, clientNumber } from "@/lib/client-cards";
import { ClientCardDialog } from "./client-card-dialog";
import { referrerLabel } from "@/lib/client-referral";

const fmt = (p: string) => (p.length === 11 ? `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}` : p);

/** База клиентов: карточки, которые клиенты заполнили сами. */
export function ClientCardsList() {
  const route = getRouteApi("/engineer");
  const q = route.useSearch().clientSearch ?? "";
  const navigate = route.useNavigate();
  const { data: result } = useSuspenseQuery(clientCardsOptions(q.slice(0, 200)));
  const cards = result.ok ? result.cards : [];
  const err = result.ok ? null : result.error;
  const [editing, setEditing] = useState<{ id: string; section: "contact" | "company" } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [share, setShare] = useState("");
  const [shareError, setShareError] = useState(false);
  const invite = useServerFn(clientInvitation);
  const invitation = useMutation({ mutationFn: invite });
  const copyLink = async (sharing = false) => {
    setShare(""); setShareError(false);
    try {
      const result = await invitation.mutateAsync({});
      if (!result.ok) { setShare(result.error); setShareError(true); return; }
      const url = new URL("/support", window.location.origin);
      url.searchParams.set("ref", result.token);
      const text = `Оставьте телефон и выберите тип обращения. ${result.kind === "master" ? "Ваш мастер —" : "Вас приглашает"} ${result.name}.`;
      if (sharing && navigator.share) {
        await navigator.share({ title: "Обратиться в Мастер Касс", text, url: url.href });
        setShare("Ссылка передана для отправки клиенту.");
      } else {
        try { await navigator.clipboard.writeText(url.href); setShare("Ваша персональная ссылка скопирована — отправьте её клиенту."); }
        catch { setShare(`Скопируйте ссылку: ${url.href}`); }
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setShare("Не удалось подготовить ссылку. Попробуйте ещё раз."); setShareError(true);
    }
  };

  return (
    <section className="mk-card mk-acc-block" aria-label="Клиенты">
      <p className="mk-cab-kicker"><Building2 size={14} aria-hidden="true" />Клиенты · {cards.length}</p>
      <p className="mb-3 text-sm opacity-70">Клиент попадает сюда после любой заявки с сайта с телефоном. Отправьте свою ссылку: клиент сам выберет тип обращения, укажет телефон и отметит согласие.</p>
      <button type="button" className="mk-onb-btn mb-3 gap-2 px-4" disabled={invitation.isPending} onClick={() => void copyLink()}><Copy size={16} aria-hidden="true" />Скопировать ссылку для клиента</button>
      <button type="button" className="mk-onb-btn mb-3 gap-2 px-4" disabled={invitation.isPending} onClick={() => void copyLink(true)}><Share2 size={16} aria-hidden="true" />Поделиться ссылкой</button>
      {share && <p role={shareError ? "alert" : "status"} className="mb-3 break-all text-sm">{share}</p>}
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
                <span className="block truncate font-medium">№ {clientNumber(c.id)} · {clientCardTitle(c)}</span>
                <span className="block truncate text-xs opacity-70">{[c.companyName && c.contactName, fmt(c.phone), c.registers.length ? `касс: ${c.registers.length}` : "анкета не заполнена"].filter(Boolean).join(" · ")}</span>
                {c.cash && <span className="mk-cash-badge" data-state={c.cash.state}>{c.cash.state === "connected" ? "Касса подключена" : "Ждём подключение кассы"}</span>}
              </span>
              <ChevronDown size={16} aria-hidden="true" className={open === c.id ? "rotate-180" : ""} />
            </button>
            {open === c.id && (
              <div className="mt-2 grid gap-2 text-sm">
                {c.referringMaster && <p><b>Клиента привёл:</b> {referrerLabel(c.referringMaster)}</p>}
                {!c.companyName && c.registers.length === 0 && <p className="opacity-70">Добавлен по заявке с сайта. Компанию и кассы можно уточнить в карточке.</p>}
                <p><b>Компания:</b> <button type="button" className="mk-client-link" onClick={() => setEditing({ id: c.id, section: "company" })}>{c.companyName || "Указать компанию"}</button></p>
                <p><b>Контакт:</b> <button type="button" className="mk-client-link" onClick={() => setEditing({ id: c.id, section: "contact" })}>{c.contactName || "Открыть контакт"}</button> · {fmt(c.phone)} <a href={`tel:+${c.phone}`} className="mk-crm-call"><Phone size={12} aria-hidden="true" />Позвонить</a></p>
                {c.cash?.state === "connected" && <div><b>Касса Эвотор:</b>
                  {c.cash.devices.length > 0
                    ? <ul className="ml-4 list-disc">{c.cash.devices.map((d, i) => <li key={i}>{cashDeviceLabel(d)}</li>)}</ul>
                    : <span> подключена, Эвотор ещё не прислал список касс этого клиента</span>}
                </div>}
                {c.cash?.state === "waiting" && <p><b>Касса Эвотор:</b> клиент ещё не установил приложение «Мастер Касс» на кассу</p>}
                {c.registers.length > 0 && <div><b>Кассы в анкете:</b>
                  <ul className="ml-4 list-disc">{c.registers.map((r, i) => <li key={i}>{r.model}</li>)}</ul>
                </div>}

                <p className="text-xs opacity-60">Добавлена {new Date(c.createdAt).toLocaleString("ru-RU")}</p>
              </div>
            )}
          </li>
        ))}
        {!err && cards.length === 0 && <li className="text-sm opacity-70">{q ? "Клиенты не найдены." : "Пока пусто: клиенты появятся после первой заявки с сайта."}</li>}
      </ul>
      {cards.length === 300 && <p className="text-sm opacity-70">Показаны первые 300 клиентов. Уточните поиск.</p>}
      {editing && <ClientCardDialog id={editing.id} section={editing.section} onClose={() => setEditing(null)} />}
    </section>
  );
}
