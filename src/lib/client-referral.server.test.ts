import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ role: vi.fn(), name: vi.fn() }));
vi.mock("./task-board.server", () => ({ listMasters: async () => [{ phone: "+79614223383", name: "Денис Иващенко" }] }));
vi.mock("./session.server", () => ({ loginSecret: () => "test-secret" }));
vi.mock("./employees.server", () => ({ getLoginRole: m.role, getDisplayName: m.name }));
import { makeClientInvitation, resolveClientInvitation } from "./client-referral.server";
import { referralToken } from "./client-referral";
const partner = "+79005557788";
beforeEach(() => { vi.clearAllMocks(); m.role.mockResolvedValue("partner"); m.name.mockResolvedValue(null); });
it("партнёр получает ссылку, не будучи мастером, и определяется как партнёр", async () => {
  const made = await makeClientInvitation(partner, "partner");
  expect(made.kind).toBe("partner");
  expect(await resolveClientInvitation(made.token)).toEqual({ phone: partner, name: "+7 900 555-77-88", kind: "partner" });
});
it("владелец без статуса мастера тоже получает ссылку", async () => {
  m.role.mockResolvedValue("owner"); m.name.mockResolvedValue("Анастасия Иващенко");
  const made = await makeClientInvitation("+79064525200", "owner");
  expect(await resolveClientInvitation(made.token)).toEqual({ phone: "+79064525200", name: "Анастасия Иващенко", kind: "owner" });
});
it("ссылка мастера остаётся прежней и определяет мастера", async () => {
  const made = await makeClientInvitation("+79614223383", "owner");
  expect(made).toMatchObject({ kind: "master", name: "Денис Иващенко" });
  expect(made.token).toMatch(/^[a-f0-9]{64}$/);
  expect(await resolveClientInvitation(made.token)).toEqual({ phone: "+79614223383", name: "Денис Иващенко" });
});
it("ссылка перестаёт работать, когда у партнёра больше нет доступа", async () => {
  const made = await makeClientInvitation(partner, "partner");
  m.role.mockResolvedValue(null);
  await expect(resolveClientInvitation(made.token)).rejects.toThrow();
});
it("клиентские роли ссылку не получают", async () => {
  await expect(makeClientInvitation("+79000000001", "director")).rejects.toThrow();
});

it("старое приглашение Дениса назначает рабочий номер, а не личный", async () => {
  const token = await referralToken("test-secret", "+79034021777");
  expect(await resolveClientInvitation(token)).toEqual({ phone: "+79614223383", name: "Денис Иващенко" });
});
