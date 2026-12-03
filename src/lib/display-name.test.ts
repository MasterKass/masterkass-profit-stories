import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ dbEmployeeRole: vi.fn() }));

vi.mock("./staff-db.server", () => ({ dbEmployeeRole: mocks.dbEmployeeRole }));

import { getDisplayName } from "./employees.server";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.dbEmployeeRole.mockResolvedValue(null);
});

describe("имя в шапке кабинета мастера", () => {
  it("владельцу отдаёт его имя без обращения к базе", async () => {
    expect(await getDisplayName("+79034021777")).toBe("Денис Иващенко");
    expect(await getDisplayName("+79064525200")).toBe("Анастасия Иващенко");
    expect(mocks.dbEmployeeRole).not.toHaveBeenCalled();
  });

  it("мастеру отдаёт имя из его карточки сотрудника", async () => {
    mocks.dbEmployeeRole.mockResolvedValue({ role: "engineer", active: true, name: "Иван Петров" });
    expect(await getDisplayName("8 (918) 123-45-67")).toBe("Иван Петров");
    expect(mocks.dbEmployeeRole).toHaveBeenCalledWith("79181234567");
  });

  it("заблокированному мастеру и неизвестному номеру имени не выдаёт", async () => {
    mocks.dbEmployeeRole.mockResolvedValue({ role: "engineer", active: false, name: "Иван Петров" });
    expect(await getDisplayName("+79181234567")).toBeNull();
    expect(await getDisplayName("+79999999999")).toBeNull();
  });

  it("при недоступной базе имя просто не показывается", async () => {
    mocks.dbEmployeeRole.mockRejectedValue(new Error("db down"));
    expect(await getDisplayName("+79181234567")).toBeNull();
  });
});
