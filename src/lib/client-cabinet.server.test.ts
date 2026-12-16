import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ query: vi.fn(), point: vi.fn(), devices: vi.fn() }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => true, local: async () => m.query }));
vi.mock("./my-point.server", () => ({ loadMyPoint: m.point }));
vi.mock("./evotor-accounts.server", () => ({ devicesForPhones: m.devices }));
import { isKnownClient, loadClientCabinet } from "./client-cabinet.server";
beforeEach(() => { vi.clearAllMocks(); m.point.mockResolvedValue(null); m.devices.mockResolvedValue({}); });
it("разовое обращение разрешает клиентский вход без подписки", async () => {
  m.query.mockResolvedValue([{ known: true }]);
  expect(await isKnownClient("+7 (918) 555-01-01")).toBe(true);
  const text = Array.from(m.query.mock.calls[0]?.[0] as TemplateStringsArray).join("");
  expect(text).toContain("mk_tasks"); expect(text).toContain("mk_client_cards");
  expect(m.query.mock.calls[0]?.slice(1)).toEqual(Array(5).fill("79185550101"));
});
it("подключение тарифа использует прежнюю карточку даже без старой точки", async () => {
  m.query.mockResolvedValueOnce([{ company_name: "ИП Лебедева", contact_name: "Анна", email: null, address: null }])
    .mockResolvedValueOnce([{ tariff: "cyan", status: "active", evotor_user_id: "register-account", trial_ends_at: null }]);
  const result = await loadClientCabinet("+79185550101");
  expect(result.company).toBe("ИП Лебедева"); expect(result.phone).toBe("+79185550101");
  expect(result.point?.state).toBe("connected"); expect(result.point?.tariff).toBe("cyan");
  expect(m.point).toHaveBeenCalledWith("79185550101");
  expect(m.devices).toHaveBeenCalledWith(["79185550101"]);
});
it("без кассы и тарифа кабинет остаётся настоящим, не демонстрационным", async () => {
  m.query.mockResolvedValueOnce([{ company_name: "", contact_name: "Анна", email: null, address: null }]).mockResolvedValueOnce([]);
  expect(await loadClientCabinet("79185550101")).toMatchObject({ name: "Анна", tariff: null, point: null });
  expect(m.devices).not.toHaveBeenCalled();
});
