import { describe, expect, it } from "vitest";
import { crmSearchKeys } from "./crm";

describe("поиск по контактам и компаниям", () => {
  it("номер с 8 ищется как с 7", () => expect(crmSearchKeys("8 918 555").digits).toBe("8918555"));
  it("полный номер с 8 приводится к 7", () => expect(crmSearchKeys("8 (918) 555-12-34").digits).toBe("79185551234"));
  it("первые буквы имени ищутся без учёта регистра", () => expect(crmSearchKeys("Алек")).toEqual({ text: "алек", digits: null }));
  it("пустой запрос показывает всех", () => expect(crmSearchKeys("  ")).toEqual({ text: null, digits: null }));
});
