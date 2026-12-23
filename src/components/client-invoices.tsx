import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Copy, CreditCard, QrCode } from "lucide-react";
import { Button } from "./ui/button";
import { InvoiceFiles, InvoiceLines } from "./invoice-parts";
import { claimMyInvoicePaid, myInvoices } from "@/lib/billing.functions";
import { STATUS_LABEL, bankQrPayload, invoiceDateLong, requisitesText, rub, type Invoice } from "@/lib/billing";

const KEY = ["my-invoices"];

/** Счета клиента: только выставленные на телефон его сессии. Статус оплаты обновляется сам. */
export function ClientInvoices() {
  const load = useServerFn(myInvoices);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: KEY, queryFn: () => load(), refetchInterval: 30_000, refetchOnWindowFocus: true });
  const [openId, setOpenId] = useState<number | null>(null);
  const invoices = data?.ok ? data.invoices : [];
  return (
    <section className="mk-card mk-acc-block mk-bill" aria-labelledby="client-invoices-title">
      <h2 id="client-invoices-title" className="text-xl font-semibold">Счета и оплата</h2>
      {isPending ? <p className="mk-cab-muted mt-2">Загружаем счета…</p>
        : isError || !data?.ok ? <div role="status" className="mt-2"><p className="mk-cab-muted">{data && !data.ok ? data.error : "Не удалось загрузить счета."}</p><Button variant="ghost" onClick={() => void refetch()}>Обновить</Button></div>
        : invoices.length === 0 ? <p className="mk-cab-muted mt-2">Счетов пока нет. Когда мы выставим счёт, он появится здесь — его можно будет скачать и оплатить.</p>
        : (
          <ul className="mk-blogtab-list">
            {invoices.map((inv) => {
              const open = openId === inv.id;
              return (
                <li key={inv.id}>
                  <button type="button" className="mk-blogtab-row" aria-expanded={open} onClick={() => setOpenId(open ? null : inv.id)}>
                    <b>Счёт № {inv.id} от {invoiceDateLong(inv.issuedAt)}<small className="mk-bill-sum">{rub(inv.totalKopecks)}</small></b>
                    <span className="mk-bill-status" data-status={inv.status}>{STATUS_LABEL[inv.status]}</span>
                    <ChevronDown aria-hidden="true" />
                  </button>
                  {open && <ClientInvoice invoice={inv} />}
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}

function ClientInvoice({ invoice }: { invoice: Invoice }) {
  const claim = useServerFn(claimMyInvoicePaid);
  const queryClient = useQueryClient();
  const [qr, setQr] = useState("");
  const [message, setMessage] = useState("");
  const paid = useMutation({
    mutationFn: () => claim({ data: { id: invoice.id } }),
    onSuccess: async (r) => { setMessage(r.ok ? "Спасибо! Проверим поступление и отметим счёт оплаченным." : r.error); await queryClient.invalidateQueries({ queryKey: KEY }); },
    onError: () => setMessage("Не удалось отметить оплату. Попробуйте ещё раз."),
  });
  const unpaid = invoice.status === "issued" || invoice.status === "claimed";
  async function toggleQr() {
    if (qr) { setQr(""); return; }
    try {
      const QRCode = await import("qrcode");
      setQr(await QRCode.toDataURL(bankQrPayload(invoice), { errorCorrectionLevel: "M", margin: 1, width: 480 }));
    } catch { setMessage("Не удалось показать QR-код. Попробуйте ещё раз."); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(requisitesText(invoice)); setMessage("Реквизиты, сумма и назначение платежа скопированы."); }
    catch { setMessage("Не получилось скопировать. Скачайте счёт — реквизиты есть в нём."); }
  }
  return (
    <div className="mk-bill-detail">
      {invoice.status === "paid" && invoice.paidAt && <p className="mk-bill-note" data-status="paid">Оплата получена {invoiceDateLong(invoice.paidAt)}. Спасибо!</p>}
      {invoice.status === "claimed" && <p className="mk-bill-note">Вы сообщили об оплате. Как только деньги поступят, счёт станет оплаченным.</p>}
      {invoice.status === "cancelled" && <p className="mk-bill-note">Счёт отменён, оплачивать его не нужно.</p>}
      <InvoiceLines invoice={invoice} />
      {invoice.status !== "cancelled" && (
        <div className="mk-blogtab-actions">
          <InvoiceFiles invoice={invoice} bank={unpaid} />
          {unpaid && <>
            <Button type="button" variant="outline" onClick={toggleQr} aria-expanded={!!qr}><QrCode aria-hidden="true" />{qr ? "Скрыть QR-код" : "QR-код для оплаты"}</Button>
            <Button type="button" variant="outline" onClick={copy}><Copy aria-hidden="true" />Скопировать реквизиты</Button>
            <Button type="button" variant="outline" disabled><CreditCard aria-hidden="true" />Оплатить картой</Button>
          </>}
        </div>
      )}
      {unpaid && <p className="mk-cab-muted">Оплата картой появится позже. Сейчас счёт можно оплатить по реквизитам, по QR-коду или загрузив файл в интернет-банк.</p>}
      {qr && <figure className="mk-bill-qr"><img src={qr} alt={`QR-код для оплаты счёта № ${invoice.id}`} width={240} height={240} /><figcaption>Откройте приложение банка и выберите оплату по QR-коду. Получатель, сумма и назначение подставятся сами.</figcaption></figure>}
      {invoice.status === "issued" && <Button type="button" onClick={() => paid.mutate()} disabled={paid.isPending}>{paid.isPending ? "Отмечаем…" : "Я оплатил"}</Button>}
      {message && <p className="mk-staff-message" role="status">{message}</p>}
    </div>
  );
}
