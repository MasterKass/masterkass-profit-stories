import { describe, expect, it, vi } from "vitest";
import { isEmployeeManager, newEmployeeSchema, resolveLoginRole } from "./employees";

describe("регистрация инженера", () => {
  it("сохраняет канонический телефон и имя", () => {
    expect(newEmployeeSchema.parse({ name: "  Иван Петров  ", phone: "8 (918) 123-45-67" })).toEqual({ name: "Иван Петров", phone: "79181234567" });
  });
  it("не принимает неполный номер", () => {
    expect(newEmployeeSchema.safeParse({ name: "Иван", phone: "918123" }).success).toBe(false);
  });
  it("не заменяет роли хозяев или демонстрационных учётных записей", () => {
    for (const phone of ["+79064525200", "+79034021777", "+79614223383", "+79000000006"]) {
      expect(newEmployeeSchema.safeParse({ name: "Иван", phone }).success).toBe(false);
    }
  });
  it("разрешает добавление только настоящим хозяевам с подтверждённой ролью", () => {
    expect(isEmployeeManager({ phone: "+79064525200", role: "owner" })).toBe(true);
    expect(isEmployeeManager({ phone: "+79034021777", role: "owner" })).toBe(true);
    expect(isEmployeeManager({ phone: "+79614223383", role: "owner" })).toBe(true);
    expect(isEmployeeManager(null)).toBe(false);
    expect(isEmployeeManager({ phone: "+79000000007", role: "owner" })).toBe(false);
    expect(isEmployeeManager({ phone: "+79064525200", role: "engineer" })).toBe(false);
    expect(isEmployeeManager({ phone: "+79181234567", role: "owner" })).toBe(false);
  });
});

describe("вход зарегистрированного инженера", () => {
  it("находит инженера по разным форматам одного телефона", async () => {
    const lookup = vi.fn(async () => ({ active: true, role: "engineer" }));
    for (const phone of ["+7 (918) 123-45-67", "89181234567", "9181234567", "79181234567"]) {
      expect(await resolveLoginRole(phone, lookup)).toBe("engineer");
    }
    expect(lookup).toHaveBeenCalledTimes(4);
    expect(lookup).toHaveBeenLastCalledWith("79181234567");
  });
  it("не пускает незарегистрированный номер", async () => {
    expect(await resolveLoginRole("+79181234567", async () => null)).toBeNull();
  });
  it("закрытие доступа лишает инженера права входа и восстановления сессии", async () => {
    expect(await resolveLoginRole("+79181234567", async () => ({ active: false, role: "engineer" }))).toBeNull();
  });
  it("запись сотрудника не может назначить хозяина", async () => {
    expect(await resolveLoginRole("+79181234567", async () => ({ active: true, role: "owner" }))).toBeNull();
  });
  it("рабочий и запасной вход Дениса сохраняют доступ хозяина независимо от сотрудников", async () => {
    const lookup = vi.fn(async () => null);
    for (const phone of ["+79614223383", "79614223383", "+79034021777"]) {
      expect(await resolveLoginRole(phone, lookup)).toBe("owner");
    }
    expect(lookup).not.toHaveBeenCalled();
  });
  it("существующий вход хозяина не зависит от базы сотрудников", async () => {
    const lookup = vi.fn(async () => null);
    expect(await resolveLoginRole("+79064525200", lookup)).toBe("owner");
    expect(lookup).not.toHaveBeenCalled();
  });
});
 describe("клиент без тарифа", () => {
  it("карточка или разовая заявка позволяют войти с клиентским доступом", async () => {
    const client = vi.fn(async () => true);
    expect(await resolveLoginRole("8 (918) 555-01-01", async () => null, client)).toBe("director");
    expect(client).toHaveBeenCalledWith("79185550101");
  });
  it("неизвестному номеру клиентский доступ не выдаётся", async () => {
    expect(await resolveLoginRole("+79185550101", async () => null, async () => false)).toBeNull();
  });
  it("заблокированный сотрудник не получает доступ через свою клиентскую карточку", async () => {
    const client = vi.fn(async () => true);
    expect(await resolveLoginRole("+79185550101", async () => ({ role: "engineer", active: false }), client)).toBeNull();
    expect(client).not.toHaveBeenCalled();
  });
});
