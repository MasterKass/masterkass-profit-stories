import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("./staff-db.server", () => ({
  usesLocalDb: () => true,
  local: async () => ({ begin: (fn: (tx: unknown) => unknown) => fn(Object.assign(db.query, { json: (v: unknown) => v })) }),
}));
import { rememberSiteClient, upsertClientCard } from "./client-cards.server";

const text = (i: number) => Array.from(db.query.mock.calls[i]?.[0] as TemplateStringsArray).join("");
beforeEach(() => { db.query.mockReset(); });

describe("база клиентов пополняется заявками с сайта", () => {
  it("новый телефон создаёт клиента с источником «сайт»", async () => {
    db.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 5 }]);
    expect(await upsertClientCard({ phone: "79005551234", contactName: "Анна", source: "site" })).toEqual({ id: "5", created: true });
    expect(text(2)).toContain("INSERT INTO mk_client_cards");
    expect(db.query.mock.calls[2]?.slice(1)).toEqual(expect.arrayContaining(["79005551234", "Анна", "site"]));
  });
  it("известный телефон дополняет карточку и не создаёт второго клиента", async () => {
    db.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 5, company_name: "ИП Иванова", contact_name: "", email: null, registers: [], services: [] }]).mockResolvedValue([]);
    expect(await upsertClientCard({ phone: "79005551234", contactName: "Анна", companyName: "Другая", email: "a@b.ru", source: "site" })).toEqual({ id: "5", created: false });
    expect(db.query).toHaveBeenCalledTimes(3);
    expect(text(2)).toContain("UPDATE mk_client_cards");
    expect(db.query.mock.calls[2]?.slice(1, 3)).toEqual(["ИП Иванова", "Анна"]);
    expect(db.query.mock.calls[2]?.slice(1)).toContain("a@b.ru");
  });
  it("заявка без телефона клиента не создаёт, а сбой базы клиентов не роняет заявку", async () => {
    await rememberSiteClient({ name: "Анна", email: "a@b.ru" });
    expect(db.query).not.toHaveBeenCalled();
    db.query.mockRejectedValue(new Error("db down"));
    await expect(rememberSiteClient({ phone: "+7 900 555-12-34" })).resolves.toBeUndefined();
  });
});
