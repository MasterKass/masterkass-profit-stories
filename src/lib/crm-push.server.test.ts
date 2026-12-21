// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPairSync, randomBytes, webcrypto } from "node:crypto";
import { demoTasks } from "./task-board-demo";
const mocks = vi.hoisted(() => ({ sql: vi.fn(), board: vi.fn(), role: vi.fn() }));
vi.mock("./staff-db.server", () => ({ local: async () => Object.assign(mocks.sql, { json: (x: unknown) => x }), usesLocalDb: () => true }));
vi.mock("./task-board.server", () => ({ listBoard: mocks.board, listMasters: async () => [{ phone: "+79614223383", name: "Денис Иващенко" }] }));
vi.mock("./employees.server", () => ({ getLoginRole: mocks.role }));
import { deliverTaskPush } from "./crm-push.server";
const base = demoTasks()[0];
if (!base) throw new Error("Missing fixture");
let ledger: Map<string, string>;
let deleted: boolean;
beforeEach(() => {
  vi.clearAllMocks(); ledger = new Map(); deleted = false;
  vi.stubGlobal("crypto", webcrypto);
  mocks.role.mockResolvedValue("engineer");
  mocks.board.mockResolvedValue([{ ...base, id: "123", pipeline: "service", stage: "assigned", status: "in_progress", assigneePhone: "+79614223383", createdAt: new Date().toISOString(), nextAt: new Date(Date.now() - 1000).toISOString() }]);
  const key = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey.export({ format: "jwk" });
  const device = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey.export({ format: "jwk" });
  if (!key.x || !key.y || !key.d || !device.x || !device.y) throw new Error("Key generation failed");
  const encodePublic = (x: string, y: string) => Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]).toString("base64url");
  vi.stubEnv("VAPID_PUBLIC_KEY", encodePublic(key.x, key.y)); vi.stubEnv("VAPID_PRIVATE_KEY", key.d); vi.stubEnv("VAPID_SUBJECT", "https://example.com");
  const subscription = { endpoint: "https://fcm.googleapis.com/fcm/send/example", expirationTime: null, keys: { p256dh: encodePublic(device.x, device.y), auth: randomBytes(16).toString("base64url") } };
  mocks.sql.mockImplementation((strings: TemplateStringsArray | string[], ...values: unknown[]) => {
    if (!Array.isArray(strings) || typeof strings[0] !== "string") return [];
    const query = strings.join("?");
    if (query.includes("SELECT * FROM mk_push_subscriptions")) return deleted ? [] : [{ endpoint: subscription.endpoint, phone: "+79614223383", subscription, created_at: new Date(Date.now() - 60_000).toISOString() }];
    if (query.includes("DISTINCT ON")) return [];
    if (query.includes("INSERT INTO mk_push_deliveries")) {
      const id = String(values[1]);
      if (ledger.has(id)) return [];
      ledger.set(id, "pending"); return [{ notice_key: id }];
    }
    if (query.includes("UPDATE mk_push_deliveries")) { ledger.set(String(values[1]), "sent"); return []; }
    if (query.includes("DELETE FROM mk_push_subscriptions")) { deleted = true; return []; }
    return [];
  });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 201 })));
});
describe("доставка push без открытого кабинета", () => {
  it("шифрует назначение и просрочку и не повторяет успешную доставку", async () => {
    expect(await deliverTaskPush()).toEqual({ ok: true, sent: 2, failed: 0 });
    expect(await deliverTaskPush()).toEqual({ ok: true, sent: 0, failed: 0 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect([...ledger.values()]).toEqual(["sent", "sent"]);
  });
  it("удаляет подписку после 410 и не отправляет на неё повторно", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 410 }));
    await deliverTaskPush();
    expect(deleted).toBe(true);
    await deliverTaskPush();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("не отправляет назначение пока заявка остаётся на обработке AI", async () => {
    mocks.board.mockResolvedValue([{ ...base, id: "123", assigneePhone: "+79614223383", nextAt: new Date(Date.now() - 1000).toISOString() }]);
    expect(await deliverTaskPush()).toEqual({ ok: true, sent: 0, failed: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("не отправляет уведомления сотруднику с закрытым доступом", async () => {
    mocks.role.mockResolvedValue(null);
    expect(await deliverTaskPush()).toEqual({ ok: true, sent: 0, failed: 0 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("ошибка доставки не отмечается как успех", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 503 }));
    expect(await deliverTaskPush()).toEqual({ ok: false, sent: 0, failed: 2 });
    expect([...ledger.values()]).toEqual(["pending", "pending"]);
  });
});