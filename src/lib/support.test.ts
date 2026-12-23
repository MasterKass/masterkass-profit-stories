import { describe, expect, it } from "vitest";
import { supportDestination, supportSchema } from "./support";
const form = { requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", name: " Анна ", phone: "8 (900) 555-12-34", category: "malfunction" as const, problem: " Не печатает чек ", consent: true };
describe("Первичное обращение", () => {
  it("требует отдельное явное согласие", () => {
    for (const consent of [false, undefined, "true"]) expect(supportSchema.safeParse({ ...form, consent }).success).toBe(false);
  });
  it("требует телефон, проверяет указанное имя и ограничивает описание", () => {
    for (const patch of [{ name: "А" }, { phone: "123" }, { problem: "a".repeat(2001) }]) expect(supportSchema.safeParse({ ...form, ...patch }).success).toBe(false);
  });
  it("нормализует контакты без обязательной почты или реквизитов компании", () => {
    expect(supportSchema.parse(form)).toMatchObject({ name: "Анна", phone: "+79005551234", problem: "Не печатает чек" });
  });
});

describe("Категории обращения", () => {
  it.each(["connect", "malfunction", "new_register", "erpk", "fn_ofd", "ofd", "marking", "store_prep"] as const)("отправляет %s без подробностей", (category) => {
    expect(supportSchema.parse({ ...form, category, problem: undefined }).problem).toBe(supportDestination(category).label);
    expect(supportSchema.parse({ ...form, category, problem: "" }).problem).toBe(supportDestination(category).label);
  });
  it("новая касса попадает в продажи", () => { expect(supportDestination("new_register")).toMatchObject({ pipeline: "sales", stage: "lead" }); });
  it("неполадки попадают в сервис", () => { expect(supportDestination("malfunction")).toMatchObject({ pipeline: "service", stage: "new" }); });
  it("ЕРВК направляется в отдельную воронку", () => { expect(supportDestination("erpk")).toMatchObject({ pipeline: "ervk", stage: "new", label: "Внесение данных в ЕРВК" }); });
  it("замена ФН направляется в отдельную воронку", () => { expect(supportDestination("fn_ofd")).toMatchObject({ pipeline: "fn_ofd", stage: "new" }); });
  it("продление ОФД направляется отдельно от замены ФН", () => {
    expect(supportDestination("ofd")).toMatchObject({ pipeline: "ofd", stage: "new", label: "Продлить подписку ОФД" });
    expect(supportDestination("fn_ofd").pipeline).not.toBe(supportDestination("ofd").pipeline);
    expect(supportSchema.parse({ ...form, category: "ofd", problem: undefined }).problem).toBe("Продлить подписку ОФД");
  });
  it("маркировка направляется в отдельную воронку", () => { expect(supportDestination("marking")).toMatchObject({ pipeline: "marking", stage: "new" }); });
  it("подготовка магазина направляется в отдельную воронку", () => { expect(supportDestination("store_prep")).toMatchObject({ pipeline: "store_prep", stage: "new", label: "Комплексная услуга «Подготовка магазина к работе»" }); });
  it("подключение к сервису направляется в отдельную воронку", () => { expect(supportDestination("connect")).toMatchObject({ pipeline: "connect", stage: "new", label: "Хочу подключиться к сервису" }); });
  it("выбор обязателен, неизвестные категории запрещены", () => { for (const category of ["", undefined, "sales"]) expect(supportSchema.safeParse({ ...form, category }).success).toBe(false); });
});

it("короткий запрос требует только телефон, тип обращения и согласие", () => {
  const parsed = supportSchema.parse({ requestId: form.requestId, category: "malfunction", phone: form.phone, consent: true });
  expect(parsed.name).toBe("");
  expect(parsed.problem).toBe("Неполадки с кассой");
  expect(supportSchema.safeParse({ ...parsed, consent: false }).success).toBe(false);
});

it("марка кассы необязательна, поддерживает другие марки и отклоняет неизвестные значения", () => {
  const form = { requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", category: "malfunction", phone: "+79005551234", consent: true };
  expect(supportSchema.parse(form).registerBrand).toBeUndefined();
  for (const registerBrand of ["Эвотор", "АТОЛ", "Кассатка", "Штрих-М", "Меркурий", "Дримкас", "Другая"]) expect(supportSchema.parse({ ...form, registerBrand }).registerBrand).toBe(registerBrand);
  expect(supportSchema.safeParse({ ...form, registerBrand: "???" }).success).toBe(false);
});
