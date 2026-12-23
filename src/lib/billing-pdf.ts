import { bankQrPayload, invoiceDateLong, invoiceTotal, lineSum, paymentPurpose, rubPlain, rublesInWords, vatIncluded, type Invoice } from "./billing";

/** Счёт на оплату в PDF. Собирается в браузере по нажатию кнопки: библиотеки и шрифт подгружаются только тогда. */
export async function invoicePdf(inv: Invoice): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, fontkit, QRCode, regularBytes, boldBytes] = await Promise.all([
    import("pdf-lib"), import("@pdf-lib/fontkit").then((m) => m.default), import("qrcode"),
    fetch("/fonts/DejaVuSans.ttf").then((r) => { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }),
    fetch("/fonts/DejaVuSans-Bold.ttf").then((r) => { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(regularBytes, { subset: true });
  const bold = await doc.embedFont(boldBytes, { subset: true });
  const W = 595, H = 842, M = 42, ink = rgb(0.1, 0.1, 0.12), line = rgb(0.7, 0.7, 0.72);
  let page = doc.addPage([W, H]);
  let y = H - M;
  type Font = typeof regular;
  const wrap = (text: string, font: Font, size: number, width: number): string[] => {
    const out: string[] = [];
    for (const paragraph of text.split("\n")) {
      let cur = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = cur ? `${cur} ${word}` : word;
        if (cur && font.widthOfTextAtSize(next, size) > width) { out.push(cur); cur = word; } else cur = next;
      }
      out.push(cur);
    }
    return out;
  };
  const room = (need: number) => { if (y - need < M) { page = doc.addPage([W, H]); y = H - M; } };
  const text = (value: string, opts: { x?: number; size?: number; font?: Font; width?: number; gap?: number } = {}) => {
    const size = opts.size ?? 9.5, font = opts.font ?? regular, x = opts.x ?? M;
    for (const l of wrap(value, font, size, opts.width ?? W - M - x)) {
      room(size + 4);
      page.drawText(l, { x, y: y - size, size, font, color: ink });
      y -= size + 4;
    }
    y -= opts.gap ?? 0;
  };
  const rule = (weight = 0.6) => { page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: weight, color: line }); };
  const s = inv.seller;

  text(s.entity, { font: bold, size: 12 });
  text(`ИНН ${s.inn} · ${s.address}`, { gap: 8 });
  rule(); y -= 8;
  const pairs: [string, string][] = [["Банк получателя", s.bankName], ["БИК", s.bik], ...(s.corrAccount ? [["Корр. счёт", s.corrAccount] as [string, string]] : []), ["Счёт получателя", s.account], ["Получатель", `${s.entity}, ИНН ${s.inn}`]];
  for (const [k, v] of pairs) {
    const top = y;
    text(k, { width: 110 });
    const after = y; y = top;
    text(v, { x: M + 120, font: bold });
    y = Math.min(y, after);
  }
  y -= 6; rule(); y -= 18;

  text(`Счёт на оплату № ${inv.id} от ${invoiceDateLong(inv.issuedAt)}`, { font: bold, size: 15, gap: 12 });
  text(`Исполнитель (поставщик): ${s.entity}, ИНН ${s.inn}, ${s.address}`, { gap: 4 });
  text(`Заказчик (покупатель): ${inv.buyerName}${inv.buyerInn ? `, ИНН ${inv.buyerInn}` : ""}, тел. +${inv.clientPhone}`, { gap: 12 });

  // Таблица позиций: № | Наименование | Кол-во | Ед. | Цена | Сумма
  const cols = [M, M + 24, M + 290, M + 335, M + 385, M + 448, W - M];
  const head = ["№", "Наименование товара, работы, услуги", "Кол-во", "Ед.", "Цена, руб.", "Сумма, руб."];
  const cell = (value: string, i: number, top: number, font: Font, right = false) => {
    const left = cols[i] ?? M, width = (cols[i + 1] ?? W - M) - left - 8, size = 8.5;
    const lines = wrap(value, font, size, width);
    lines.forEach((l, n) => page.drawText(l, { x: right ? left + 4 + width - font.widthOfTextAtSize(l, size) : left + 4, y: top - 12 - n * 11.5, size, font, color: ink }));
    return lines.length * 11.5 + 8;
  };
  const row = (values: string[], font: Font) => {
    const height = Math.max(...values.map((v, i) => wrap(v, font, 8.5, (cols[i + 1] ?? W - M) - (cols[i] ?? M) - 8).length * 11.5 + 8));
    room(height + 2);
    const top = y;
    values.forEach((v, i) => cell(v, i, top, font, i >= 4));
    y = top - height;
    for (const x of cols) page.drawLine({ start: { x, y: top }, end: { x, y }, thickness: 0.6, color: line });
    rule();
  };
  rule(); row(head, bold);
  inv.lines.forEach((l, i) => row([String(i + 1), l.name, String(l.qty), l.unit, rubPlain(l.priceKopecks), rubPlain(lineSum(l))], regular));
  y -= 10;

  const total = invoiceTotal(inv.lines), vat = vatIncluded(inv.lines);
  const totals: [string, string][] = [["Итого:", rubPlain(total)], [vat ? "В том числе НДС:" : "НДС:", vat ? rubPlain(vat) : "не облагается"], ["Всего к оплате:", `${rubPlain(total)} руб.`]];
  for (const [k, v] of totals) {
    room(16);
    page.drawText(k, { x: W - M - 250, y: y - 10, size: 10, font: bold, color: ink });
    page.drawText(v, { x: W - M - bold.widthOfTextAtSize(v, 10), y: y - 10, size: 10, font: bold, color: ink });
    y -= 16;
  }
  y -= 8;
  text(`Всего наименований ${inv.lines.length}, на сумму ${rubPlain(total)} руб.`);
  text(rublesInWords(total), { font: bold, gap: 8 });
  text(`Назначение платежа: ${paymentPurpose(inv)}`, { gap: 4 });
  if (inv.comment) text(inv.comment, { gap: 4 });

  room(150);
  const qr = await doc.embedPng(await QRCode.toDataURL(bankQrPayload(inv), { errorCorrectionLevel: "M", margin: 1, width: 360 }));
  const top = y - 14;
  page.drawImage(qr, { x: W - M - 110, y: top - 110, width: 110, height: 110 });
  page.drawText("Оплата по QR-коду в приложении банка", { x: W - M - 110 - regular.widthOfTextAtSize("Оплата по QR-коду в приложении банка", 8) - 10, y: top - 12, size: 8, font: regular, color: ink });
  page.drawText("Исполнитель", { x: M, y: top - 70, size: 10, font: bold, color: ink });
  page.drawLine({ start: { x: M + 80, y: top - 72 }, end: { x: M + 220, y: top - 72 }, thickness: 0.6, color: ink });
  if (s.signer) page.drawText(s.signer, { x: M + 228, y: top - 70, size: 10, font: regular, color: ink });
  return doc.save();
}
