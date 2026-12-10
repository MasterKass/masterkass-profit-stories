import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn(), remove: vi.fn(), has: vi.fn(), config: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator = (d: unknown): unknown => d;
  const builder = {
    inputValidator: (v: (d: unknown) => unknown) => { validator = v; return builder; },
    handler: (h: (d: { data: unknown }) => unknown) => (input?: { data?: unknown }) => h({ data: validator(input?.data) }),
  };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("./session.server", () => ({ readSession: mocks.read }));
vi.mock("./task-board.server", () => ({ listMasters: async () => [{ phone: "+79034021777", name: "Денис Иващенко" }] }));
vi.mock("./staff-db.server", () => ({ usesLocalDb: () => true }));
vi.mock("./crm-push.server", () => ({ savePush: mocks.save, removePush: mocks.remove, hasPush: mocks.has, pushConfig: mocks.config }));
import { subscribeCrmPush, unsubscribeCrmPush, getCrmPushState } from "./crm-push.functions";
const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/example", keys: { p256dh: "a".repeat(87), auth: "a".repeat(22) } };
beforeEach(() => { vi.clearAllMocks(); mocks.config.mockReturnValue({ publicKey: "test" }); mocks.has.mockResolvedValue(true); });
describe("подписка телефона мастера", () => {
  it("запрещает подписку без входа", async () => {
    mocks.read.mockResolvedValue(null);
    expect((await subscribeCrmPush({ data: subscription })).ok).toBe(false);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("подписывает телефон Дениса по сессии, без номера из браузера", async () => {
    mocks.read.mockResolvedValue({ role: "owner", phone: "+79034021777" });
    expect((await subscribeCrmPush({ data: subscription })).ok).toBe(true);
    expect(mocks.save).toHaveBeenCalledWith("+79034021777", subscription);
  });
  it("Анастасия не подписывается как мастер", async () => {
    mocks.read.mockResolvedValue({ role: "owner", phone: "+79064525200" });
    expect((await subscribeCrmPush({ data: subscription })).ok).toBe(false);
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("отключает и проверяет только подписку текущего номера", async () => {
    mocks.read.mockResolvedValue({ role: "engineer", phone: "+79034021777" });
    await unsubscribeCrmPush({ data: { endpoint: subscription.endpoint } });
    expect(mocks.remove).toHaveBeenCalledWith("+79034021777", subscription.endpoint);
    expect((await getCrmPushState({ data: { endpoint: subscription.endpoint } })).active).toBe(true);
    expect(mocks.has).toHaveBeenCalledWith("+79034021777", subscription.endpoint);
  });
});