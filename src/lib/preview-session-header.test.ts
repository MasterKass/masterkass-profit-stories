import { beforeEach, describe, expect, it, vi } from "vitest";

const req = vi.hoisted(() => ({ url: "https://xn--e1aybc.xn--80aaouh0afeae.xn--p1ai/_serverFn/x", headers: {} as Record<string, string>, cookie: undefined as string | undefined }));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: () => req.cookie,
  setCookie: vi.fn(),
  deleteCookie: vi.fn(),
  getRequestHeader: (n: string) => req.headers[n.toLowerCase()],
  getRequest: () => ({ url: req.url }),
}));
vi.mock("@/integrations/supabase/client.server", () => { throw new Error("нет базы в тесте"); });

import { signSession } from "./session-token";

describe("ключ входа заголовком X-MK-Session", () => {
  beforeEach(() => { process.env["LOGIN_CODE_SECRET"] = "test-secret"; req.cookie = undefined; });
  const owner = async () => signSession("test-secret", { sid: "s1", phone: "+79064525200", role: "owner", iat: Date.now(), exp: Date.now() + 60_000, reg: false });

  it("в предпросмотре Lovable заголовок открывает сессию владельца", async () => {
    req.url = "https://id-preview--6cb982d2-0ea7-44fd-a6b9-6f2fb8e3fd0d.lovable.app/_serverFn/x";
    req.headers = { "x-mk-session": await owner() };
    const { readSession } = await import("./session.server");
    expect((await readSession())?.phone).toBe("+79064525200");
  });

  it("на мастеркасс.рф заголовок не принимается — только кука", async () => {
    req.url = "https://xn--e1aybc.xn--80aaouh0afeae.xn--p1ai/_serverFn/x";
    req.headers = { "x-mk-session": await owner() };
    const { readSession } = await import("./session.server");
    expect(await readSession()).toBeNull();
  });

  it("в предпросмотре старая кука не закрывает действующий ключ из заголовка", async () => {
    req.url = "https://id-preview--6cb982d2-0ea7-44fd-a6b9-6f2fb8e3fd0d.lovable.app/_serverFn/x";
    req.cookie = await signSession("test-secret", { sid: "old", phone: "+79000000007", role: "owner", iat: Date.now(), exp: Date.now() + 60_000, reg: false });
    req.headers = { "x-mk-session": await owner() };
    const { readSession } = await import("./session.server");
    expect((await readSession())?.phone).toBe("+79064525200");
  });

  it("на мастеркасс.рф старая кука демо-номера не пускает, даже с заголовком", async () => {
    req.url = "https://xn--e1aybc.xn--80aaouh0afeae.xn--p1ai/_serverFn/x";
    req.cookie = await signSession("test-secret", { sid: "old", phone: "+79000000007", role: "owner", iat: Date.now(), exp: Date.now() + 60_000, reg: false });
    req.headers = { "x-mk-session": await owner() };
    const { readSession } = await import("./session.server");
    expect(await readSession()).toBeNull();
  });
});
