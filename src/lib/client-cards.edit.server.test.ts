import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ local: true, sql: vi.fn(), from: vi.fn(), query: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => m.local, local: async () => Object.assign(m.sql, { json: (v: unknown) => v }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: m.from } }));
import { editClientCard, readClientCard } from "./client-cards.server";
const contact = { id: "2", section: "contact" as const, contactName: "Ольга", email: "olga@example.ru", contactAddress: "Адрес контакта", contactNote: "Заметка" };
const company = { id: "2", section: "company" as const, companyName: "ИП Тест", inn: "0123456789", address: "Адрес компании", note: null, registers: [{ model: "АТОЛ 91Ф", serial: "123", registrationNumber: "456" }], services: [] };
beforeEach(() => {
  vi.clearAllMocks(); m.local = true; m.sql.mockResolvedValue([{ id: 2 }]); m.query = {};
  for (const name of ["select", "eq", "order", "limit", "update"]) m.query[name] = vi.fn(() => m.query);
  m.query["maybeSingle"] = vi.fn(async () => ({ data: { id: 2 }, error: null })); m.from.mockReturnValue(m.query);
});
for (const local of [true, false]) describe(local ? "Selectel" : "Lovable Cloud", () => {
  it("контакт обновляется отдельно от компании и телефона", async () => {
    m.local = local;
    expect(await editClientCard(contact)).toBe(true);
    if (local) {
      const sql = Array.from(m.sql.mock.calls[0]?.[0] as TemplateStringsArray).join("");
      expect(sql).toContain("contact_address="); expect(sql).toContain("WHERE id="); expect(sql).not.toMatch(/company_name=|phone=|registers=/);
    } else {
      expect(m.query["update"]).toHaveBeenCalledWith(expect.objectContaining({ contact_name: "Ольга", contact_address: "Адрес контакта" }));
      const patch = m.query["update"]?.mock.calls[0]?.[0]; expect(patch).not.toHaveProperty("phone"); expect(patch).not.toHaveProperty("company_name");
      expect(m.query["eq"]).toHaveBeenCalledWith("id", 2);
    }
  });
  it("компания сохраняет кассы и оба номера, не меняя контакт", async () => {
    m.local = local; expect(await editClientCard(company)).toBe(true);
    if (local) {
      const sql = Array.from(m.sql.mock.calls[0]?.[0] as TemplateStringsArray).join(""); expect(sql).toContain("registers="); expect(sql).not.toMatch(/contact_name=|phone=/);
      expect(m.sql.mock.calls[0]?.slice(1)).toContainEqual(company.registers);
    } else expect(m.query["update"]).toHaveBeenCalledWith(expect.objectContaining({ registers: company.registers, inn: "0123456789" }));
  });
  it("не создаёт клиента, если карточки нет", async () => {
    m.local = local; m.sql.mockResolvedValue([]); m.query["maybeSingle"]?.mockResolvedValue({ data: null, error: null });
    expect(await editClientCard(contact)).toBe(false);
  });
  it("точное чтение отсутствующей карточки не подменяет её другим клиентом", async () => {
    m.local = local; m.sql.mockResolvedValue([]); m.query["maybeSingle"]?.mockResolvedValue({ data: null, error: null });
    expect(await readClientCard({ id: "2" })).toBeNull();
    if (!local) expect(m.query["eq"]).toHaveBeenCalledWith("id", 2);
  });
});
