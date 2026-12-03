import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readSession: vi.fn(), endSession: vi.fn(), startSession: vi.fn(), getLoginRole: vi.fn(),
  rpc: vi.fn(), from: vi.fn(), demoAllowed: vi.fn(() => false), checkCode: vi.fn(), callCheckStatus: vi.fn(), addCallCheck: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (input: unknown): unknown => input;
    const builder = {
      inputValidator: (validator: (input: unknown) => unknown) => { validate = validator; return builder; },
      handler: (handler: (input: { data: unknown }) => unknown) => (input?: { data?: unknown }) => handler({ data: validate(input?.data) }),
    };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn(), getRequestIP: () => "127.0.0.1" }));
vi.mock("./session.server", () => ({
  readSession: mocks.readSession,
  readSessionWithToken: async () => { const c = await mocks.readSession(); return c ? { claims: c, token: "t" } : null; },
  endSession: mocks.endSession, startSession: mocks.startSession,
  loginSecret: () => "test-only-secret", endOtherSessions: vi.fn(), demoAllowed: mocks.demoAllowed,
}));
vi.mock("./employees.server", () => ({ getLoginRole: mocks.getLoginRole }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc, from: mocks.from } }));
vi.mock("./sms-login.server", () => ({
  CODE_TTL_MS: 300000, checkCode: mocks.checkCode, callCheckStatus: mocks.callCheckStatus,
  addCallCheck: mocks.addCallCheck, randomCode: () => "4821", sendSms: vi.fn(async () => true), signCode: vi.fn(async () => "test-token"),
}));

import { listEmployees, registerEngineer, setEmployeeAccess } from "./employees.functions";
import { requestLoginCode, verifyLoginCode, checkLoginCall } from "./sms-login.functions";
import { getMySession } from "./session.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readSession.mockResolvedValue(null);
  mocks.getLoginRole.mockResolvedValue("engineer");
  mocks.checkCode.mockResolvedValue("ok");
  mocks.rpc.mockResolvedValue({ error: null });
  vi.stubEnv("SMS_RU_API_ID", "test-only-provider");
});

describe("защищённое добавление сотрудников", () => {
  it("посетитель без сессии не может читать, регистрировать или блокировать сотрудников", async () => {
    expect((await listEmployees()).ok).toBe(false);
    expect((await registerEngineer({ data: { phone: "+79181234567", name: "Иван" } })).ok).toBe(false);
    expect((await setEmployeeAccess({ data: { phone: "+79181234567", active: false } })).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("инженер и демонстрационный хозяин не могут регистрировать сотрудников", async () => {
    for (const session of [{ phone: "+79181234567", role: "engineer" }, { phone: "+79000000007", role: "owner" }]) {
      mocks.readSession.mockResolvedValue(session);
      expect((await registerEngineer({ data: { phone: "+79181234568", name: "Иван" } })).ok).toBe(false);
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("хозяин регистрирует инженера с нормализованным номером", async () => {
    mocks.readSession.mockResolvedValue({ phone: "+79064525200", role: "owner" });
    expect(await registerEngineer({ data: { phone: "8 (918) 123-45-67", name: " Иван Петров " } })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("mk_register_engineer", { p_phone: "79181234567", p_name: "Иван Петров", p_created_by_phone: "+79064525200" });
  });
  it("повторная регистрация не сообщает об успешном сохранении", async () => {
    mocks.readSession.mockResolvedValue({ phone: "+79064525200", role: "owner" });
    mocks.rpc.mockResolvedValue({ error: { code: "23505" } });
    expect((await registerEngineer({ data: { phone: "+79181234567", name: "Иван" } })).ok).toBe(false);
  });
});

describe("одна проверка роли для всех способов входа инженера", () => {
  it("вход по звонку проверяет сохранённую роль и создаёт инженерную сессию только после подтверждения звонка", async () => {
    mocks.addCallCheck.mockResolvedValue({ checkId: "test-check", callPhone: "78001234567", callPhonePretty: "+7 800 123-45-67" });
    expect((await requestLoginCode({ data: { phone: "89181234567", via: "call" } })).ok).toBe(true);
    mocks.callCheckStatus.mockResolvedValue("wait");
    expect((await checkLoginCall({ data: { phone: "89181234567", checkId: "test-check", token: "test-token" } })).ok).toBe(false);
    expect(mocks.startSession).not.toHaveBeenCalled();
    mocks.callCheckStatus.mockResolvedValue("ok");
    expect(await checkLoginCall({ data: { phone: "89181234567", checkId: "test-check", token: "test-token" } })).toEqual({ ok: true, role: "engineer", phone: "+79181234567" });
    expect(mocks.getLoginRole).toHaveBeenLastCalledWith("+79181234567");
    expect(mocks.startSession).toHaveBeenCalledWith("+79181234567", "engineer");
  });
  it("вход по коду использует сохранённую роль инженера", async () => {
    expect(await verifyLoginCode({ data: { phone: "89181234567", code: "4821", token: "test-token" } })).toEqual({ ok: true, role: "engineer", phone: "+79181234567" });
    expect(mocks.getLoginRole).toHaveBeenCalledWith("+79181234567");
    expect(mocks.startSession).toHaveBeenCalledWith("+79181234567", "engineer");
  });
  it("неверный код не создаёт сессию", async () => {
    mocks.checkCode.mockResolvedValue("wrong");
    expect((await verifyLoginCode({ data: { phone: "+79181234567", code: "0000", token: "test-token" } })).ok).toBe(false);
    expect(mocks.startSession).not.toHaveBeenCalled();
  });
  it("при следующем посещении возвращает инженера, а при закрытом доступе завершает сессию", async () => {
    mocks.readSession.mockResolvedValue({ phone: "+79181234567", role: "engineer" });
    expect(await getMySession()).toEqual({ phone: "+79181234567", role: "engineer" });
    mocks.getLoginRole.mockResolvedValue(null);
    expect(await getMySession()).toBeNull();
    expect(mocks.endSession).toHaveBeenCalledOnce();
  });
});

describe("кнопка «Хозяин» в демо-входе", () => {
  it("в предпросмотре входит под настоящим номером владельца", async () => {
    mocks.demoAllowed.mockReturnValue(true);
    mocks.getLoginRole.mockResolvedValue("owner");
    expect(await verifyLoginCode({ data: { phone: "+79000000007", code: "1234", token: "test-token" } })).toEqual({ ok: true, role: "owner", phone: "+79064525200" });
    expect(mocks.startSession).toHaveBeenCalledWith("+79064525200", "owner");
  });
  it("кнопка Дениса входит под его номером", async () => {
    mocks.demoAllowed.mockReturnValue(true);
    mocks.getLoginRole.mockResolvedValue("owner");
    expect(await verifyLoginCode({ data: { phone: "+79000000008", code: "1234", token: "test-token" } })).toEqual({ ok: true, role: "owner", phone: "+79034021777" });
  });
  it("на боевом сайте не пускает", async () => {
    mocks.demoAllowed.mockReturnValue(false);
    mocks.getLoginRole.mockResolvedValue("owner");
    expect((await verifyLoginCode({ data: { phone: "+79000000007", code: "1234", token: "test-token" } })).ok).toBe(false);
    expect(mocks.startSession).not.toHaveBeenCalled();
  });
});
