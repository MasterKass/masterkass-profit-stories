import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ query: vi.fn(), devices: vi.fn(), list: vi.fn(), upsert: vi.fn() }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => true, local: async () => Object.assign(db.query, { json: (v: unknown) => v }) }));
vi.mock("./evotor-accounts.server", () => ({ devicesForPhones: db.devices }));
vi.mock("./client-cards.server", () => ({ listClientCards: db.list, upsertClientCard: db.upsert }));
import { cashForPhones, importPointClients, listClientsWithCash } from "./client-cash.server";

const card = (phone: string) => ({ id: "1", phone, companyName: "Салон", contactName: "", registers: [], services: [] });
beforeEach(() => { for (const m of Object.values(db)) m.mockReset(); db.devices.mockResolvedValue({}); db.upsert.mockResolvedValue({ id: "1", created: true }); });

describe("касса в карточке клиента", () => {
  it("подключена только при установке приложения и идущем периоде или подписке", async () => {
    db.query.mockResolvedValueOnce(["list"]).mockResolvedValueOnce([
      { client_phone: "79064525201", status: "trial", evotor_user_id: "01-1" },
      { client_phone: "79005550002", status: "trial", evotor_user_id: null },
      { client_phone: "79005550003", status: "cancelled", evotor_user_id: "01-3" },
    ]);
    db.devices.mockResolvedValue({ "79064525201": [{ name: "Касса 1", model: "6", serial: "00307", updatedAt: "2026-12-01T00:00:00.000Z" }] });
    const cash = await cashForPhones(["79064525201", "79005550002", "79005550003", "79005550004"]);
    expect(cash["79064525201"]).toEqual({ state: "connected", devices: [{ name: "Касса 1", model: "6", serial: "00307" }] });
    expect(cash["79005550002"]?.state).toBe("waiting");
    expect(cash["79005550003"]?.state).toBe("waiting");
    expect(cash["79005550004"]).toBeUndefined();
    expect(db.devices).toHaveBeenCalledWith(["79064525201"]);
  });
  it("прежняя точка становится карточкой клиента по своему телефону", async () => {
    db.query.mockResolvedValueOnce([
      { client_phone: "79064525201", name: "Салон красоты Анастасия", owner_name: null, address: "Ростов-на-Дону" },
      { client_phone: "123", name: "Без телефона", owner_name: null, address: null },
    ]);
    expect(await importPointClients()).toBe(1);
    expect(db.upsert).toHaveBeenCalledTimes(1);
    expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({ phone: "79064525201", companyName: "Салон красоты Анастасия", address: "Ростов-на-Дону", source: "point" }));
  });
  it("сбой статуса кассы не прячет клиентов", async () => {
    db.query.mockRejectedValue(new Error("db down"));
    db.list.mockResolvedValue([card("79064525201")]);
    expect(await listClientsWithCash("")).toEqual([{ ...card("79064525201"), cash: null }]);
  });
});
