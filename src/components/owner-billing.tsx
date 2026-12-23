import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "./ui/select";
import { InvoiceFiles, InvoiceLines } from "./invoice-parts";
import { createOwnerInvoice, findBillingClient, getOwnerBilling, saveBillingRequisites, saveOwnerPriceItem, setOwnerInvoiceStatus, setOwnerPriceItemActive } from "@/lib/billing.functions";
import {
  KIND_LABEL, PRICE_SECTIONS, STATUS_LABEL, VAT_RATES, invoiceDateLong, invoiceInputSchema, parseRub, priceItemSchema, requisitesSchema, rub, rubPlain, vatLabel,
  type Invoice, type ItemKind, type PriceItem, type PriceSection, type Requisites, type VatRate,
} from "@/lib/billing";
import { formatPhone } from "@/lib/login";

export const OWNER_BILLING_KEY = ["owner-billing"];
type Billing = Awaited<ReturnType<typeof getOwnerBilling>>;
type View = "invoices" | PriceSection | "requisites";
const VIEWS: { value: View; label: string }[] = [{ value: "invoices", label: "Счета" }, ...PRICE_SECTIONS, { value: "requisites", label: "Реквизиты" }];
const firstIssue = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Проверьте поля";

/** «Хозяин → Оплаты»: счета клиентам, справочник услуг, товаров и абонентского обслуживания, реквизиты для счетов. */
export function OwnerBilling() {
  const load = useServerFn(getOwnerBilling);
  const { data, isPending, isError } = useQuery({ queryKey: OWNER_BILLING_KEY, queryFn: () => load() });
  const [view, setView] = useState<View>("invoices");
  return (
    <section className="mk-card mk-own-files mk-blogtab mk-bill" aria-labelledby="billing-title">
      <h2 id="billing-title" className="text-lg font-semibold">Оплаты: счета и прайс</h2>
      <nav className="mk-bill-nav" aria-label="Разделы оплат">
        {VIEWS.map((v) => <button key={v.value} type="button" aria-pressed={view === v.value} onClick={() => setView(v.value)}>{v.label}</button>)}
      </nav>
      {isPending && <p className="mk-staff-empty">Загружаем…</p>}
      {isError && <p className="mk-staff-error" role="alert">Не удалось загрузить данные. Обновите страницу или войдите заново.</p>}
      {data && view === "invoices" && <Invoices data={data} onRequisites={() => setView("requisites")} />}
      {data && view === "requisites" && <RequisitesForm data={data} />}
      {data && view !== "invoices" && view !== "requisites" && <Catalog key={view} section={view} items={data.items} />}
    </section>
  );
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: OWNER_BILLING_KEY });
}

function Invoices({ data, onRequisites }: { data: Billing; onRequisites: () => void }) {
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [created, setCreated] = useState("");
  const s = data.summary;
  return (
    <>
      <dl className="mk-cab-stats">
        <div><dt>Ожидают оплаты</dt><dd>{rub(s.awaitingSum)} · {s.awaiting}</dd></div>
        <div><dt>На проверке</dt><dd>{rub(s.claimedSum)} · {s.claimed}</dd></div>
        <div><dt>Оплачено за месяц</dt><dd>{rub(s.paidMonth)}</dd></div>
      </dl>
      {!data.requisites && (
        <div className="mk-bill-note mt-4"><p>Чтобы выставлять счета, заполните банковские реквизиты — они печатаются в счёте и попадают в QR-код.</p>
          <Button type="button" variant="outline" className="mt-2" onClick={onRequisites}>Заполнить реквизиты</Button></div>
      )}
      {data.requisites && !creating && <Button type="button" className="mt-4" onClick={() => { setCreating(true); setCreated(""); }}><Plus aria-hidden="true" />Выставить счёт</Button>}
      {created && <p className="mk-staff-message" role="status">{created}</p>}
      {creating && <NewInvoice items={data.items} onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); setOpenId(id); setCreated(`Счёт № ${id} выставлен. Клиент видит его в своём кабинете.`); }} />}
      {data.invoices.length === 0 ? <p className="mk-staff-empty">Счетов пока нет.</p> : (
        <ul className="mk-blogtab-list">
          {data.invoices.map((inv) => {
            const open = openId === inv.id;
            return (
              <li key={inv.id}>
                <button type="button" className="mk-blogtab-row" aria-expanded={open} onClick={() => setOpenId(open ? null : inv.id)}>
                  <b>№ {inv.id} · {inv.buyerName}<small className="mk-bill-sum">{rub(inv.totalKopecks)}</small></b>
                  <span className="mk-bill-status" data-status={inv.status}>{STATUS_LABEL[inv.status]}</span>
                  <ChevronDown aria-hidden="true" />
                </button>
                {open && <OwnerInvoice invoice={inv} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function OwnerInvoice({ invoice }: { invoice: Invoice }) {
  const act = useServerFn(setOwnerInvoiceStatus);
  const refresh = useRefresh();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState("");
  const change = useMutation({
    mutationFn: (action: "confirm" | "cancel") => act({ data: { id: invoice.id, action } }),
    onSuccess: async (r) => { setError(r.ok ? "" : r.error); setConfirmCancel(false); await refresh(); },
    onError: () => setError("Не удалось сохранить. Попробуйте ещё раз."),
  });
  const unpaid = invoice.status === "issued" || invoice.status === "claimed";
  return (
    <div className="mk-bill-detail">
      <p className="mk-cab-muted">
        Выставлен {invoiceDateLong(invoice.issuedAt)} · {formatPhone(invoice.clientPhone)}{invoice.buyerInn ? ` · ИНН ${invoice.buyerInn}` : ""}
        {invoice.claimedAt && <><br />Клиент сообщил об оплате {invoiceDateLong(invoice.claimedAt)}</>}
        {invoice.paidAt && <><br />Оплата подтверждена {invoiceDateLong(invoice.paidAt)}</>}
        {invoice.cancelledAt && <><br />Отменён {invoiceDateLong(invoice.cancelledAt)}</>}
      </p>
      <InvoiceLines invoice={invoice} />
      <div className="mk-blogtab-actions">
        {unpaid && <Button type="button" onClick={() => change.mutate("confirm")} disabled={change.isPending}>Подтвердить оплату</Button>}
        <InvoiceFiles invoice={invoice} />
        {unpaid && (confirmCancel
          ? <><Button type="button" variant="destructive" onClick={() => change.mutate("cancel")} disabled={change.isPending}>Да, отменить счёт</Button><Button type="button" variant="ghost" onClick={() => setConfirmCancel(false)}>Не отменять</Button></>
          : <Button type="button" variant="ghost" onClick={() => setConfirmCancel(true)}>Отменить счёт</Button>)}
      </div>
      {unpaid && <p className="mk-cab-muted">Подтверждайте оплату, когда деньги пришли на счёт: клиент сразу увидит «Оплачен».</p>}
      {error && <p className="mk-staff-error" role="alert">{error}</p>}
    </div>
  );
}

type DraftLine = { key: number; itemId: number; qty: string; price: string };

function NewInvoice({ items, onClose, onCreated }: { items: PriceItem[]; onClose: () => void; onCreated: (id: number) => void }) {
  const create = useServerFn(createOwnerInvoice);
  const find = useServerFn(findBillingClient);
  const refresh = useRefresh();
  const active = items.filter((i) => i.active);
  const byId = new Map(items.map((i) => [i.id, i]));
  const [phone, setPhone] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerInn, setBuyerInn] = useState("");
  const [comment, setComment] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const lookup = useMutation({
    mutationFn: () => find({ data: { phone } }),
    onSuccess: (r) => { if (r.ok) { setBuyerName(r.name); setBuyerInn(r.inn); setHint("Покупатель подставлен из карточки клиента. Проверьте название для счёта."); } else setHint(r.error); },
    onError: () => setHint("Не удалось найти клиента. Заполните покупателя вручную."),
  });
  const saving = useMutation({
    mutationFn: (input: z.output<typeof invoiceInputSchema>) => create({ data: input }),
    onSuccess: async (r) => { if (!r.ok) { setError(r.error); return; } await refresh(); onCreated(r.id); },
    onError: () => setError("Не удалось выставить счёт. Попробуйте ещё раз."),
  });
  const patch = (key: number, part: Partial<DraftLine>) => setLines((list) => list.map((l) => (l.key === key ? { ...l, ...part } : l)));
  const total = lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (parseRub(l.price) || 0), 0);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving.isPending) return;
    setError("");
    const parsed = invoiceInputSchema.safeParse({
      phone, buyerName, buyerInn, comment,
      lines: lines.map((l) => ({ itemId: l.itemId, qty: Number(l.qty), priceKopecks: parseRub(l.price) ?? 0 })),
    });
    if (!parsed.success) { setError(firstIssue(parsed.error)); return; }
    saving.mutate(parsed.data);
  }

  return (
    <form className="mk-bill-form" onSubmit={submit} aria-label="Новый счёт">
      <div className="mk-bill-grid">
        <div className="mk-blogtab-field">
          <Label htmlFor="inv-phone">Телефон клиента</Label>
          <Input id="inv-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="+7 900 000-00-00" />
          <small>Счёт появится в кабинете клиента с этим телефоном.</small>
        </div>
        <div className="mk-blogtab-field" style={{ alignSelf: "start" }}>
          <Label aria-hidden="true">&nbsp;</Label>
          <Button type="button" variant="outline" onClick={() => lookup.mutate()} disabled={lookup.isPending}><Search aria-hidden="true" />Найти в карточках клиентов</Button>
        </div>
      </div>
      {hint && <p className="mk-cab-muted" role="status">{hint}</p>}
      <div className="mk-bill-grid">
        <div className="mk-blogtab-field"><Label htmlFor="inv-buyer">Покупатель (как в счёте)</Label><Input id="inv-buyer" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} maxLength={300} /></div>
        <div className="mk-blogtab-field"><Label htmlFor="inv-inn">ИНН покупателя</Label><Input id="inv-inn" inputMode="numeric" value={buyerInn} onChange={(e) => setBuyerInn(e.target.value.replace(/\D/g, "").slice(0, 12))} /></div>
      </div>

      <div>
        {lines.map((l) => {
          const item = byId.get(l.itemId);
          return (
            <div className="mk-bill-line" key={l.key}>
              <p>{item?.name}<small>{item ? `${KIND_LABEL[item.kind]} · ${item.unit} · ${vatLabel(item.vat)}` : ""}</small></p>
              <div className="mk-blogtab-field"><Label htmlFor={`inv-qty-${l.key}`}>Количество</Label><Input id={`inv-qty-${l.key}`} inputMode="numeric" value={l.qty} onChange={(e) => patch(l.key, { qty: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></div>
              <div className="mk-blogtab-field"><Label htmlFor={`inv-price-${l.key}`}>Цена, ₽</Label><Input id={`inv-price-${l.key}`} inputMode="decimal" value={l.price} onChange={(e) => patch(l.key, { price: e.target.value })} /></div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Убрать позицию: ${item?.name ?? ""}`} onClick={() => setLines((list) => list.filter((x) => x.key !== l.key))}><Trash2 aria-hidden="true" /></Button>
            </div>
          );
        })}
        <div className="mk-blogtab-field mt-2">
          <Label htmlFor="inv-add">Добавить позицию из прайса</Label>
          <Select value="" onValueChange={(value) => {
            const item = byId.get(Number(value));
            if (item) setLines((list) => [...list, { key: Date.now(), itemId: item.id, qty: "1", price: item.priceKopecks === null ? "" : rubPlain(item.priceKopecks) }]);
          }}>
            <SelectTrigger id="inv-add"><SelectValue placeholder="Выберите услугу, товар или тариф" /></SelectTrigger>
            <SelectContent>
              {PRICE_SECTIONS.map((sec) => {
                const group = active.filter((i) => i.section === sec.value);
                return group.length ? <SelectGroup key={sec.value}><SelectLabel>{sec.label}</SelectLabel>{group.map((i) => <SelectItem key={i.id} value={String(i.id)}>{i.name}</SelectItem>)}</SelectGroup> : null;
              })}
            </SelectContent>
          </Select>
          <small>Товар и работа добавляются отдельными позициями. Если цены в прайсе нет, впишите её здесь.</small>
        </div>
      </div>

      <div className="mk-blogtab-field"><Label htmlFor="inv-comment">Комментарий в счёте (необязательно)</Label><Input id="inv-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} /></div>
      <p className="mk-bill-total"><span>Итого по счёту</span><b>{rub(total)}</b></p>
      {error && <p className="mk-staff-error" role="alert">{error}</p>}
      <div className="mk-blogtab-actions">
        <Button type="submit" disabled={saving.isPending}>{saving.isPending ? "Выставляем…" : "Выставить счёт клиенту"}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>Отмена</Button>
      </div>
    </form>
  );
}

function Catalog({ section, items }: { section: PriceSection; items: PriceItem[] }) {
  const [openId, setOpenId] = useState<number | "new" | null>(null);
  const [newKind, setNewKind] = useState<ItemKind>("service");
  const mine = items.filter((i) => i.section === section);
  const active = mine.filter((i) => i.active), removed = mine.filter((i) => !i.active);
  const groups: { title: string | null; kind: ItemKind; list: PriceItem[] }[] = section === "subscription"
    ? [{ title: "Тарифы", kind: "service", list: active.filter((i) => i.kind === "service") }, { title: "Товары: дополнительные пакеты ИИ", kind: "product", list: active.filter((i) => i.kind === "product") }]
    : [{ title: null, kind: section, list: active }];
  const row = (item: PriceItem) => {
    const open = openId === item.id;
    return (
      <li key={item.id}>
        <button type="button" className="mk-blogtab-row" aria-expanded={open} onClick={() => setOpenId(open ? null : item.id)}>
          <b>{item.name}<small>{item.unit} · {vatLabel(item.vat)}{item.code ? ` · ${item.code}` : ""}</small></b>
          <span>{item.priceKopecks === null ? "цена не указана" : rub(item.priceKopecks)}</span>
          <ChevronDown aria-hidden="true" />
        </button>
        {open && <ItemEditor key={item.id} item={item} section={section} onDone={() => setOpenId(null)} />}
      </li>
    );
  };
  return (
    <>
      <p className="mk-cab-muted mt-4">Названия — полные, как в счёте. Изменение цены действует на новые счета; уже выставленные не меняются.</p>
      {groups.map((g) => (
        <div key={g.kind}>
          {g.title && <h3 className="mk-bill-group">{g.title}</h3>}
          {g.list.length ? <ul className="mk-blogtab-list">{g.list.map(row)}</ul> : <p className="mk-staff-empty">Позиций пока нет.</p>}
          {openId === "new" && newKind === g.kind
            ? <ItemEditor section={section} kind={g.kind} onDone={() => setOpenId(null)} />
            : <Button type="button" variant="outline" className="mt-3" onClick={() => { setNewKind(g.kind); setOpenId("new"); }}><Plus aria-hidden="true" />Добавить позицию</Button>}
        </div>
      ))}
      {removed.length > 0 && <><h3 className="mk-bill-group">Убраны из прайса</h3><ul className="mk-blogtab-list">{removed.map(row)}</ul></>}
    </>
  );
}

function ItemEditor({ item, section, kind, onDone }: { item?: PriceItem; section: PriceSection; kind?: ItemKind; onDone: () => void }) {
  const save = useServerFn(saveOwnerPriceItem);
  const setActive = useServerFn(setOwnerPriceItemActive);
  const refresh = useRefresh();
  const itemKind = item?.kind ?? kind ?? "service";
  const [name, setName] = useState(item?.name ?? "");
  const [unit, setUnit] = useState(item?.unit ?? (section === "subscription" ? (itemKind === "product" ? "пакет" : "месяц") : itemKind === "product" ? "шт." : "услуга"));
  const [price, setPrice] = useState(item?.priceKopecks == null ? "" : rubPlain(item.priceKopecks));
  const [vat, setVat] = useState<VatRate>(item?.vat ?? "none");
  const [code, setCode] = useState(item?.code ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [error, setError] = useState("");
  const id = item ? `item-${item.id}` : `item-new-${itemKind}`;
  const saving = useMutation({
    mutationFn: (input: z.output<typeof priceItemSchema>) => save({ data: input }),
    onSuccess: async (r) => { if (!r.item) { setError("Этой позиции уже нет."); return; } await refresh(); onDone(); },
    onError: () => setError("Не удалось сохранить позицию. Попробуйте ещё раз."),
  });
  const toggling = useMutation({
    mutationFn: (active: boolean) => setActive({ data: { id: item!.id, active } }),
    onSuccess: async () => { await refresh(); onDone(); },
    onError: () => setError("Не удалось сохранить. Попробуйте ещё раз."),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving.isPending) return;
    setError("");
    const priceKopecks = parseRub(price);
    if (priceKopecks === undefined) { setError("Цена — число в рублях, например 1500 или 1 950,50. Можно оставить пустой."); return; }
    const parsed = priceItemSchema.safeParse({ ...(item ? { id: item.id } : {}), section, kind: itemKind, name, code, unit, priceKopecks, vat, note });
    if (!parsed.success) { setError(firstIssue(parsed.error)); return; }
    saving.mutate(parsed.data);
  }
  return (
    <form className="mk-blogtab-editor" onSubmit={submit} aria-label={item ? `Позиция: ${item.name}` : "Новая позиция"}>
      <div className="mk-blogtab-field">
        <Label htmlFor={`${id}-name`}>Полное наименование для счёта · {KIND_LABEL[itemKind].toLowerCase()}</Label>
        <Textarea id={`${id}-name`} rows={2} value={name} onChange={(e) => setName(e.target.value)} maxLength={300} />
      </div>
      <div className="mk-bill-grid">
        <div className="mk-blogtab-field"><Label htmlFor={`${id}-price`}>Цена за единицу, ₽</Label><Input id={`${id}-price`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="не указана" /></div>
        <div className="mk-blogtab-field"><Label htmlFor={`${id}-unit`}>Единица измерения</Label><Input id={`${id}-unit`} value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={30} /></div>
        <div className="mk-blogtab-field">
          <Label htmlFor={`${id}-vat`}>НДС</Label>
          <Select value={vat} onValueChange={(v) => setVat(v as VatRate)}>
            <SelectTrigger id={`${id}-vat`}><SelectValue /></SelectTrigger>
            <SelectContent>{VAT_RATES.map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="mk-blogtab-field"><Label htmlFor={`${id}-code`}>Код / артикул</Label><Input id={`${id}-code`} value={code} onChange={(e) => setCode(e.target.value)} maxLength={60} /></div>
      </div>
      <div className="mk-blogtab-field"><Label htmlFor={`${id}-note`}>Примечание для себя</Label><Input id={`${id}-note`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /><small>В счёт не попадает.</small></div>
      {error && <p className="mk-staff-error" role="alert">{error}</p>}
      <div className="mk-blogtab-actions">
        <Button type="submit" disabled={saving.isPending}>{saving.isPending ? "Сохраняем…" : "Сохранить"}</Button>
        {item && <Button type="button" variant="outline" disabled={toggling.isPending} onClick={() => toggling.mutate(!item.active)}>{item.active ? "Убрать из прайса" : "Вернуть в прайс"}</Button>}
        <Button type="button" variant="ghost" onClick={onDone}>Отмена</Button>
      </div>
    </form>
  );
}

const REQ_FIELDS: { key: keyof Requisites; label: string; hint?: string; numeric?: number }[] = [
  { key: "entity", label: "Продавец (как в счёте)" },
  { key: "inn", label: "ИНН", numeric: 12 },
  { key: "address", label: "Адрес" },
  { key: "bankName", label: "Банк получателя" },
  { key: "bik", label: "БИК", numeric: 9 },
  { key: "account", label: "Расчётный счёт", numeric: 20 },
  { key: "corrAccount", label: "Корреспондентский счёт", numeric: 20 },
  { key: "signer", label: "Подпись в счёте", hint: "Например: Иващенко Д.П. Можно оставить пустым." },
];

function RequisitesForm({ data }: { data: Billing }) {
  const save = useServerFn(saveBillingRequisites);
  const refresh = useRefresh();
  const [form, setForm] = useState<Requisites>(data.requisites ?? { ...data.defaults, bankName: "", bik: "", account: "", corrAccount: "", signer: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const saving = useMutation({
    mutationFn: (input: Requisites) => save({ data: input }),
    onSuccess: async () => { setMessage("Реквизиты сохранены. Они попадут в новые счета."); await refresh(); },
    onError: () => setError("Не удалось сохранить реквизиты. Попробуйте ещё раз."),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setMessage("");
    const parsed = requisitesSchema.safeParse(form);
    if (!parsed.success) { setError(firstIssue(parsed.error)); return; }
    saving.mutate(parsed.data);
  }
  return (
    <form className="mk-bill-form" onSubmit={submit} aria-label="Реквизиты для счетов">
      <p className="mk-cab-muted">Эти реквизиты печатаются в счёте, попадают в QR-код и файл для банк-клиента. Уже выставленные счета сохраняют реквизиты на дату выставления.</p>
      <div className="mk-bill-grid">
        {REQ_FIELDS.map((f) => (
          <div className="mk-blogtab-field" key={f.key}>
            <Label htmlFor={`req-${f.key}`}>{f.label}</Label>
            <Input id={`req-${f.key}`} value={form[f.key]} {...(f.numeric ? { inputMode: "numeric" as const } : {})}
              onChange={(e) => setForm({ ...form, [f.key]: f.numeric ? e.target.value.replace(/\D/g, "").slice(0, f.numeric) : e.target.value })} />
            {f.hint && <small>{f.hint}</small>}
          </div>
        ))}
      </div>
      {error && <p className="mk-staff-error" role="alert">{error}</p>}
      {message && <p className="mk-staff-message" role="status">{message}</p>}
      <div className="mk-blogtab-actions"><Button type="submit" disabled={saving.isPending}>{saving.isPending ? "Сохраняем…" : "Сохранить реквизиты"}</Button></div>
    </form>
  );
}
