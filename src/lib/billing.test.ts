import { describe, expect, it } from "vitest";
import { bankExchangeFile, bankQrPayload, encodeCp1251, invoiceInputSchema, invoiceTotal, kindForSection, moscowBounds, nextInvoiceStatus, parseRub, paymentPurpose, priceItemSchema, requisitesSchema, rublesInWords, summarize, vatIncluded, type Invoice } from "./billing";

const seller = { entity: "ИП Иващенко Д.П.", inn: "616843619334", address: "Ростов-на-Дону, ул. Максима Горького 151", bankName: "Банк «Пример»", bik: "044525974", account: "40802810000000000001", corrAccount: "30101810145250000974", signer: "" };
const invoice: Invoice = {
  id: 12, clientPhone: "79185550101", buyerName: "ООО «Берег»", buyerInn: "6161000000", status: "issued", totalKopecks: 250000, comment: "",
  lines: [{ name: "Диагностика работы смарт-терминала Эвотор", kind: "service", unit: "услуга", qty: 1, priceKopecks: 100000, vat: "none" },
    { name: "Фискальный накопитель", kind: "product", unit: "шт.", qty: 1, priceKopecks: 150000, vat: "none" }],
  seller, issuedAt: "2026-12-23T11:00:00.000Z", claimedAt: null, paidAt: null, cancelledAt: null,
};

describe("прайс", () => {
  it("в услугах позиция всегда услуга, в товарах — товар, в абонентском обслуживании тип выбирают", () => {
    expect(kindForSection("service", "product")).toBe("service");
    expect(kindForSection("product", "service")).toBe("product");
    expect(kindForSection("subscription", "product")).toBe("product");
    const item = { section: "product", kind: "service", name: "Сканер 2D", code: "", unit: "шт.", priceKopecks: null, vat: "none", note: "" };
    expect(priceItemSchema.parse(item).kind).toBe("product");
  });
  it("пустая цена остаётся пустой, а не нулём", () => {
    expect(parseRub("")).toBeNull();
    expect(parseRub("1 950,50 ₽")).toBe(195050);
    expect(parseRub("много")).toBeUndefined();
  });
});

describe("счёт", () => {
  it("товар и услуга идут отдельными строками, сумма — количество на цену", () => {
    expect(invoiceTotal(invoice.lines)).toBe(250000);
    expect(invoiceTotal([{ qty: 3, priceKopecks: 195000 }])).toBe(585000);
  });
  it("счёт без позиций или без цены не выставляется", () => {
    const base = { phone: "+79185550101", buyerName: "ООО «Берег»", buyerInn: "", comment: "" };
    expect(invoiceInputSchema.safeParse({ ...base, lines: [] }).success).toBe(false);
    expect(invoiceInputSchema.safeParse({ ...base, lines: [{ itemId: 1, qty: 1, priceKopecks: 0 }] }).success).toBe(false);
    expect(invoiceInputSchema.safeParse({ ...base, lines: [{ itemId: 1, qty: 1, priceKopecks: 100000 }] }).success).toBe(true);
  });
  it("НДС считается включённым в цену; без ставки — не облагается", () => {
    expect(vatIncluded(invoice.lines)).toBe(0);
    expect(paymentPurpose(invoice)).toBe("Оплата по счёту № 12 от 23.12.2026. НДС не облагается.");
    expect(vatIncluded([{ ...invoice.lines[0]!, priceKopecks: 122000, vat: "22" }])).toBe(22000);
  });
  it("клиент только сообщает об оплате; оплаченным счёт делает владелец", () => {
    expect(nextInvoiceStatus("issued", "claim")).toBe("claimed");
    expect(nextInvoiceStatus("claimed", "claim")).toBeNull();
    expect(nextInvoiceStatus("issued", "confirm")).toBe("paid");
    expect(nextInvoiceStatus("claimed", "confirm")).toBe("paid");
    expect(nextInvoiceStatus("claimed", "cancel")).toBe("cancelled");
  });
  it("оплаченный и отменённый счёт больше не меняются", () => {
    for (const status of ["paid", "cancelled"] as const)
      for (const action of ["claim", "confirm", "cancel"] as const) expect(nextInvoiceStatus(status, action)).toBeNull();
  });
  it("сумма прописью", () => {
    expect(rublesInWords(250000)).toBe("Две тысячи пятьсот рублей 00 копеек");
    expect(rublesInWords(2100150)).toBe("Двадцать одна тысяча один рубль 50 копеек");
    expect(rublesInWords(101)).toBe("Один рубль 01 копейка");
  });
});

describe("оплата через банк", () => {
  it("реквизиты без 20-значного счёта и 9-значного БИК не сохраняются", () => {
    expect(requisitesSchema.safeParse(seller).success).toBe(true);
    expect(requisitesSchema.safeParse({ ...seller, account: "4080281" }).success).toBe(false);
    expect(requisitesSchema.safeParse({ ...seller, bik: "04452" }).success).toBe(false);
  });
  it("QR-код несёт получателя, сумму в копейках и назначение платежа", () => {
    expect(bankQrPayload(invoice)).toBe("ST00012|Name=ИП Иващенко Д.П.|PersonalAcc=40802810000000000001|BankName=Банк «Пример»|BIC=044525974|CorrespAcc=30101810145250000974|PayeeINN=616843619334|Sum=250000|Purpose=Оплата по счёту № 12 от 23.12.2026. НДС не облагается.");
  });
  it("файл для банк-клиента содержит получателя, сумму и номер счёта", () => {
    const file = bankExchangeFile(invoice, new Date("2026-12-23T11:00:00Z"));
    expect(file.startsWith("1CClientBankExchange\r\n")).toBe(true);
    for (const part of ["Номер=12", "Дата=23.12.2026", "Сумма=2500.00", "ПолучательСчет=40802810000000000001", "ПолучательБИК=044525974", "ПлательщикИНН=6161000000", "КонецФайла"]) expect(file).toContain(`${part}\r\n`);
  });
  it("файл кодируется в Windows-1251", () => {
    expect(Array.from(encodeCp1251("Аяё№1·"))).toEqual([0xc0, 0xff, 0xb8, 0xb9, 0x31, 0xb7]);
  });
});

describe("сводка оплат", () => {
  it("месяц и день считаются по московскому времени", () => {
    expect(moscowBounds(new Date("2026-12-31T21:30:00Z"))).toEqual({ day: "2026-12-31T21:00:00.000Z", month: "2026-12-31T21:00:00.000Z" });
  });
  it("в выручку месяца входят только подтверждённые оплаты этого месяца", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const s = summarize([
      { status: "issued", totalKopecks: 100000, paidAt: null, clientPhone: "79000000001" },
      { status: "claimed", totalKopecks: 50000, paidAt: null, clientPhone: "79000000002" },
      { status: "paid", totalKopecks: 195000, paidAt: "2026-12-23T08:00:00.000Z", clientPhone: "79000000003" },
      { status: "paid", totalKopecks: 385000, paidAt: "2026-12-02T08:00:00.000Z", clientPhone: "79000000003" },
      { status: "paid", totalKopecks: 999900, paidAt: "2026-11-30T20:00:00.000Z", clientPhone: "79000000004" },
      { status: "cancelled", totalKopecks: 700000, paidAt: null, clientPhone: "79000000005" },
    ], now);
    expect(s).toEqual({ awaiting: 1, awaitingSum: 100000, claimed: 1, claimedSum: 50000, paidMonth: 580000, paidToday: 195000, payingClients: 1 });
  });
});
