import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ query: vi.fn(), rpc: vi.fn(), client: vi.fn(), from: vi.fn(), update: vi.fn(), eq: vi.fn(), local: true }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => mocks.local, local: async () => ({ begin: (fn: (tx: unknown) => unknown) => fn(mocks.query) }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc, from: mocks.from } }));
vi.mock("./client-cards.server", () => ({ rememberSiteClient: mocks.client }));
import { saveSupport } from "./support.server";
const form = { requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", name: "Анна", phone: "+79005551234", category: "malfunction" as const, problem: "Не печатает чек", consent: true as const };
beforeEach(() => { vi.clearAllMocks(); mocks.local = true; mocks.from.mockReturnValue({ update: mocks.update }); mocks.update.mockReturnValue({ eq: mocks.eq }); mocks.eq.mockReturnValue({ eq: mocks.eq, error: null }); });
describe("Сохранение обращения", () => {
  it("повторная отправка возвращает ту же задачу без второй записи", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 42 }]);
    expect(await saveSupport(form)).toBe("42");
    expect(mocks.query).toHaveBeenCalledTimes(2);
  });
  it("сохраняет проблему, согласие, ответственного Дениса и фото в одной транзакции", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: 3, known: true }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
    expect(await saveSupport(form, { name: "ошибка.png", mime: "image/png", bytes: new Uint8Array([1,2]) })).toBe("42");
    const calls = mocks.query.mock.calls;
    expect(calls[4]?.slice(1)).toContain("+79614223383");
    expect(calls[4]?.slice(1)).toContain(form.problem);
    expect(calls[4]?.slice(1)).toContain(form.requestId);
    expect(Array.from(calls[4]?.[0] as TemplateStringsArray).join("")).toContain("consent_at");
    expect(calls[6]?.slice(1)).toContain("AQI=");
  });
  it("повторное обращение с известного номера идёт на существующего клиента, новый не создаётся", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: 3, known: true }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
    await saveSupport(form);
    const calls = mocks.query.mock.calls;
    const upsert = Array.from(calls[3]?.[0] as TemplateStringsArray).join("");
    expect(upsert).toContain("ON CONFLICT (phone) DO UPDATE SET name = COALESCE(mk_crm_contacts.name, EXCLUDED.name)");
    expect(calls[3]?.slice(1)).toContain("79005551234");
    expect(calls[4]?.slice(1, 3)).toEqual([7, 3]);
    expect(String(calls[5]?.[2])).toContain("новый клиент не создавался");
  });
  it("обращение пополняет базу клиентов на Selectel и в черновике", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: 3, known: true }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
    await saveSupport(form);
    mocks.local = false; mocks.rpc.mockResolvedValue({ data: 43, error: null });
    await saveSupport(form);
    expect(mocks.client).toHaveBeenCalledTimes(2);
    expect(mocks.client).toHaveBeenCalledWith({ phone: form.phone, name: form.name });
  });
  it("ограничивает повторные новые обращения", async () => {
    mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 5 }]);
    await expect(saveSupport(form)).rejects.toThrow("support_rate_limit");
    expect(mocks.query).toHaveBeenCalledTimes(3);
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("черновик использует постоянное хранилище, а не фиктивный успех", async () => {
    mocks.local = false; mocks.rpc.mockResolvedValue({ data: 42, error: null });
    expect(await saveSupport(form)).toBe("42");
    expect(mocks.rpc).toHaveBeenCalledWith("mk_submit_support_category", expect.objectContaining({ p_request: form.requestId, p_problem: form.problem, p_assignee: "+79614223383" }));
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    await expect(saveSupport(form)).rejects.toThrow("offline");
  });
});

it.each([ ["connect", "connect", "new", "Хочу подключиться к сервису"], ["new_register", "sales", "lead", "Купить новую кассу"], ["malfunction", "service", "new", "Неполадки с кассой"], ["erpk", "ervk", "new", "Внесение данных в ЕРВК"], ["fn_ofd", "fn_ofd", "new", "Замена ФН"], ["ofd", "ofd", "new", "Продлить подписку ОФД"], ["marking", "marking", "new", "Маркировка"], ["store_prep", "store_prep", "new", "Комплексная услуга «Подготовка магазина к работе»"]] as const)("сохраняет направление %s на Selectel и в Cloud", async (category, pipeline, stage, label) => {
  mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: 3, known: true }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
  await saveSupport({ ...form, category });
  expect(mocks.query.mock.calls[4]?.slice(1)).toEqual(expect.arrayContaining([pipeline, stage, `${label}: ${form.problem}`]));
  mocks.local = false; mocks.rpc.mockResolvedValue({ data: 42, error: null });
  await saveSupport({ ...form, category });
  expect(mocks.rpc).toHaveBeenCalledWith("mk_submit_support_category", expect.objectContaining({ p_category: category }));
});

it("персональное приглашение сохраняет мастера в заявке и карточке", async () => {
  mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: null }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
  const referral = { phone: "+79005550000", name: "Мастер приглашения" };
  await saveSupport({ ...form, name: "" }, undefined, referral);
  expect(mocks.query.mock.calls[4]?.slice(1)).toContain(referral.phone);
  expect(String(mocks.query.mock.calls[5]?.[2])).toContain(referral.name);
  expect(mocks.client).toHaveBeenCalledWith({ phone: form.phone, name: "", source: JSON.stringify({ kind: "site", referral }) });
});

it("по ссылке партнёра задачу получает мастер, а партнёр остаётся в истории и карточке", async () => {
  mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: null }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
  const referral = { phone: "+79005557788", name: "Елена Иванова", kind: "partner" as const };
  await saveSupport({ ...form, name: "", category: "connect" }, undefined, referral);
  const task = mocks.query.mock.calls[4]?.slice(1);
  expect(task).toContain("+79614223383");
  expect(task).not.toContain(referral.phone);
  expect(String(mocks.query.mock.calls[5]?.[2])).toContain("По персональной ссылке партнёра: Елена Иванова.");
  expect(mocks.client).toHaveBeenCalledWith({ phone: form.phone, name: "", source: JSON.stringify({ kind: "site", referral }) });
});

it("марка кассы сохраняется в задаче и передаётся в карточку в обоих хранилищах", async () => {
  mocks.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ n: 0 }]).mockResolvedValueOnce([{ id: 7, company_id: null }]).mockResolvedValueOnce([{ id: 42 }]).mockResolvedValue([]);
  await saveSupport({ ...form, registerBrand: "АТОЛ" });
  expect(Array.from(mocks.query.mock.calls[4]?.[0] as TemplateStringsArray).join("")).toContain("register_brand");
  expect(mocks.query.mock.calls[4]?.slice(1)).toContain("АТОЛ");
  expect(mocks.client).toHaveBeenCalledWith(expect.objectContaining({ registerBrand: "АТОЛ" }));
  mocks.local = false; mocks.rpc.mockResolvedValue({ data: 42, error: null });
  await saveSupport({ ...form, registerBrand: "АТОЛ" });
  expect(mocks.update).toHaveBeenCalledWith({ register_brand: "АТОЛ" });
  expect(mocks.eq).toHaveBeenCalledWith("support_request_id", form.requestId);
});
