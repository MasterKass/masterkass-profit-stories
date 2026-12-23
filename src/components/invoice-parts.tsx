import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "./ui/button";
import { deliverFile } from "./data-path-doc";
import { KIND_LABEL, bankExchangeFile, encodeCp1251, lineSum, rub, vatIncluded, type Invoice } from "@/lib/billing";

/** Строки счёта: товар и услуга всегда отдельными позициями, с пометкой типа. */
export function InvoiceLines({ invoice }: { invoice: Invoice }) {
  const vat = vatIncluded(invoice.lines);
  return (
    <div className="mk-bill-lines">
      <ol>
        {invoice.lines.map((l, i) => (
          <li key={i}>
            <div><span>{l.name}</span><small>{KIND_LABEL[l.kind]} · {l.qty} {l.unit} × {rub(l.priceKopecks)}</small></div>
            <b>{rub(lineSum(l))}</b>
          </li>
        ))}
      </ol>
      <p className="mk-bill-total"><span>Всего к оплате{vat ? ` · в том числе НДС ${rub(vat)}` : " · без НДС"}</span><b>{rub(invoice.totalKopecks)}</b></p>
      {invoice.comment && <p className="mk-cab-muted">{invoice.comment}</p>}
    </div>
  );
}

/** Скачивание счёта в PDF и, по желанию, файла платёжки для интернет-банка. */
export function InvoiceFiles({ invoice, bank = false }: { invoice: Invoice; bank?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pdf() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const { invoicePdf } = await import("@/lib/billing-pdf");
      const bytes = await invoicePdf(invoice);
      deliverFile(new Blob([bytes as BlobPart], { type: "application/pdf" }), `schet-${invoice.id}.pdf`);
    } catch { setError("Не удалось подготовить счёт. Проверьте интернет и попробуйте ещё раз."); }
    setBusy(false);
  }
  const bankFile = () => deliverFile(new Blob([encodeCp1251(bankExchangeFile(invoice)) as BlobPart], { type: "text/plain" }), `schet-${invoice.id}-bank.txt`);
  return (
    <>
      <Button type="button" variant="outline" onClick={pdf} disabled={busy}><Download aria-hidden="true" />{busy ? "Готовим счёт…" : "Скачать счёт (PDF)"}</Button>
      {bank && <Button type="button" variant="outline" onClick={bankFile}><Download aria-hidden="true" />Файл для банк-клиента</Button>}
      {error && <p className="mk-staff-error basis-full" role="alert">{error}</p>}
    </>
  );
}
