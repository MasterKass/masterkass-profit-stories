import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ session: vi.fn(), role: vi.fn(), header: vi.fn(), list: vi.fn(), move: vi.fn(), insert: vi.fn(), items: vi.fn(), req: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (d: unknown): unknown => d;
  const b = { inputValidator: (v: typeof validate) => { validate = v; return b; }, handler: (h: (d: { data: unknown }) => unknown) => async (input?: { data?: unknown }) => h({ data: validate(input?.data) }) };
  return b;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: m.header }));
vi.mock("./session.server", () => ({ readSession: m.session }));
vi.mock("./employees.server", () => ({ getLoginRole: m.role }));
vi.mock("./billing.server", () => ({ listInvoices: m.list, moveInvoice: m.move, insertInvoice: m.insert, listPriceItems: m.items, readRequisites: m.req, savePriceItem: m.save, billingSummary: vi.fn(), saveRequisites: vi.fn(), setPriceItemActive: vi.fn() }));
import { claimMyInvoicePaid, createOwnerInvoice, getOwnerBilling, myInvoices, saveOwnerPriceItem, setOwnerInvoiceStatus } from "./billing.functions";

const seller = { entity: "ИП Иващенко Д.П.", inn: "616843619334", address: "Ростов-на-Дону", bankName: "Банк", bik: "044525974", account: "40802810000000000001", corrAccount: "", signer: "" };
const item = { id: 3, section: "service", kind: "service", name: "Диагностика работы смарт-терминала Эвотор", code: "", unit: "услуга", priceKopecks: 100000, vat: "none", note: "", active: true };
const input = { phone: "8 918 555-01-01", buyerName: "ООО «Берег»", buyerInn: "", comment: "", lines: [{ itemId: 3, qty: 2, priceKopecks: 100000 }] };
const asOwner = () => { m.session.mockResolvedValue({ phone: "+79064525200", role: "owner" }); m.role.mockResolvedValue("owner"); };
beforeEach(() => {
  vi.clearAllMocks(); m.session.mockResolvedValue({ phone: "+79185550101", role: "director" }); m.role.mockResolvedValue("director");
  m.list.mockResolvedValue([]); m.move.mockResolvedValue(true); m.items.mockResolvedValue([item]); m.req.mockResolvedValue(seller); m.insert.mockResolvedValue({ id: 7 });
});

it("клиент видит только счета телефона своей сессии", async () => {
  expect((await myInvoices()).ok).toBe(true);
  expect(m.list).toHaveBeenCalledWith("79185550101");
  expect(m.header).toHaveBeenCalledWith("Cache-Control", "no-store");
});
it("«Я оплатил» отмечает только выставленный счёт этого клиента и не делает его оплаченным", async () => {
  expect(await claimMyInvoicePaid({ data: { id: 7 } })).toEqual({ ok: true });
  expect(m.move).toHaveBeenCalledWith(7, ["issued"], "claimed", "79185550101");
});
it("посетитель, мастер и партнёр не видят счета и не отмечают оплату", async () => {
  for (const s of [null, { phone: "+79185550101", role: "engineer" }, { phone: "+79185550101", role: "partner" }]) {
    m.session.mockResolvedValue(s);
    expect((await myInvoices()).ok).toBe(false);
    expect((await claimMyInvoicePaid({ data: { id: 7 } })).ok).toBe(false);
  }
  expect(m.list).not.toHaveBeenCalled(); expect(m.move).not.toHaveBeenCalled();
});
it("клиент и мастер не открывают прайс, не выставляют счета и не подтверждают оплату", async () => {
  for (const role of ["director", "engineer"]) {
    m.session.mockResolvedValue({ phone: "+79185550101", role });
    await expect(getOwnerBilling()).rejects.toThrow("Нет доступа");
    await expect(createOwnerInvoice({ data: input })).rejects.toThrow("Нет доступа");
    await expect(setOwnerInvoiceStatus({ data: { id: 7, action: "confirm" } })).rejects.toThrow("Нет доступа");
    await expect(saveOwnerPriceItem({ data: { ...item, id: 3 } })).rejects.toThrow("Нет доступа");
  }
  expect(m.insert).not.toHaveBeenCalled(); expect(m.move).not.toHaveBeenCalled(); expect(m.save).not.toHaveBeenCalled();
});
it("сессия владельца, у которого роль уже снята, доступа не даёт", async () => {
  m.session.mockResolvedValue({ phone: "+79064525200", role: "owner" }); m.role.mockResolvedValue("engineer");
  await expect(setOwnerInvoiceStatus({ data: { id: 7, action: "confirm" } })).rejects.toThrow("Нет доступа");
});
it("владелец выставляет счёт: название и тип из прайса, сумма из количества и цены, телефон приведён к одному виду", async () => {
  asOwner();
  expect(await createOwnerInvoice({ data: input })).toEqual({ ok: true, id: 7 });
  expect(m.insert).toHaveBeenCalledWith(expect.objectContaining({
    clientPhone: "79185550101", totalKopecks: 200000, seller, createdBy: "79064525200",
    lines: [{ name: item.name, kind: "service", unit: "услуга", qty: 2, priceKopecks: 100000, vat: "none" }],
  }));
});
it("без реквизитов и по убранной из прайса позиции счёт не выставляется", async () => {
  asOwner();
  m.req.mockResolvedValue(null);
  expect((await createOwnerInvoice({ data: input })).ok).toBe(false);
  m.req.mockResolvedValue(seller); m.items.mockResolvedValue([{ ...item, active: false }]);
  expect((await createOwnerInvoice({ data: input })).ok).toBe(false);
  expect(m.insert).not.toHaveBeenCalled();
});
it("владелец подтверждает оплату только у неоплаченного счёта", async () => {
  asOwner();
  expect(await setOwnerInvoiceStatus({ data: { id: 7, action: "confirm" } })).toEqual({ ok: true });
  expect(m.move).toHaveBeenCalledWith(7, ["issued", "claimed"], "paid");
  m.move.mockResolvedValue(false);
  expect((await setOwnerInvoiceStatus({ data: { id: 7, action: "cancel" } })).ok).toBe(false);
});
