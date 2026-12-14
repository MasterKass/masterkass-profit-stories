import { describe, expect, it } from "vitest";
import { supportDestination, supportSchema } from "./support";
const form = { requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", name: " Анна ", phone: "8 (900) 555-12-34", category: "malfunction" as const, problem: " Не печатает чек ", consent: true };
describe("Первичное обращение", () => {
  it("требует отдельное явное согласие", () => {
    for (const consent of [false, undefined, "true"]) expect(supportSchema.safeParse({ ...form, consent }).success).toBe(false);
  });
  it("требует имя, телефон и описание проблемы", () => {
    for (const patch of [{ name: "" }, { phone: "123" }, { problem: "" }, { problem: "a".repeat(2001) }]) expect(supportSchema.safeParse({ ...form, ...patch }).success).toBe(false);
  });
  it("нормализует контакты без обязательной почты или реквизитов компании", () => {
    expect(supportSchema.parse(form)).toMatchObject({ name: "Анна", phone: "+79005551234", problem: "Не печатает чек" });
  });
});

describe("Категории обращения", () => {
  it("новая касса попадает в продажи", () => { expect(supportDestination("new_register")).toMatchObject({ pipeline: "sales", stage: "lead" }); });
  it("неполадки попадают в сервис", () => { expect(supportDestination("malfunction")).toMatchObject({ pipeline: "service", stage: "new" }); });
  it("ЕРПК пока направляется в сервис с отдельным названием", () => { expect(supportDestination("erpk")).toMatchObject({ pipeline: "service", stage: "new", label: "Внесение данных в ЕРПК" }); });
  it("выбор обязателен, неизвестные категории запрещены", () => { for (const category of ["", undefined, "sales"]) expect(supportSchema.safeParse({ ...form, category }).success).toBe(false); });
});
