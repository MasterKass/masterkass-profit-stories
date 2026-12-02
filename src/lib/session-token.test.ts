import { describe, expect, it } from "vitest";
import { signSession, verifySession } from "./session-token";

const claims = { sid: "a1", phone: "+79034021777", role: "owner" as const, iat: 1, exp: Date.now() + 365 * 86400_000, reg: false };

describe("постоянная сессия", () => {
  it("подписанный ключ принимается и возвращает номер и роль", async () => {
    const t = await signSession("s", claims);
    expect(await verifySession("s", t)).toMatchObject({ phone: "+79034021777", role: "owner" });
  });
  it("ключ с другим секретом или изменёнными данными отвергается", async () => {
    const t = await signSession("s", claims);
    expect(await verifySession("other", t)).toBeNull();
    const forged = (await signSession("x", { ...claims, phone: "+79064525200" })).split(".")[0] + "." + t.split(".")[1];
    expect(await verifySession("s", forged)).toBeNull();
  });
  it("просроченный ключ отвергается", async () => {
    const t = await signSession("s", claims);
    expect(await verifySession("s", t, claims.exp + 1)).toBeNull();
  });
});
