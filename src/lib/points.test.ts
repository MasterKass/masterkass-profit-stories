import { describe, expect, it } from "vitest";
import { linkState, newPointSchema } from "./points";

describe("подключение точки", () => {
  it("номер приводится к 7XXXXXXXXXX", () => {
    const p = newPointSchema.parse({ phone: "8 (906) 452-52-00", name: "Кофейня Утро", evotorAccount: "new" });
    expect(p.phone).toBe("79064525200");
  });
  it("без названия точки не сохраняем", () => {
    expect(newPointSchema.safeParse({ phone: "+79064525200", name: "", evotorAccount: "new" }).success).toBe(false);
  });
  it("касса подключена только после установки приложения и старта периода", () => {
    expect(linkState(null)).toBe("waiting");
    expect(linkState({ status: "pending", evotor_user_id: null })).toBe("waiting");
    expect(linkState({ status: "trial", evotor_user_id: null })).toBe("waiting");
    expect(linkState({ status: "trial", evotor_user_id: "u1" })).toBe("connected");
  });
});
