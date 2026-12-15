// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate: (v: unknown) => unknown = (v) => v;
  const builder = { inputValidator: (v: (d: unknown) => unknown) => { validate = v; return builder; }, handler: (h: (d: { data: unknown }) => unknown) => async (input: { data: unknown }) => h({ data: await validate(input.data) }) };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("./support.server", () => ({ saveSupport: mocks.save }));
vi.mock("./session.server", () => ({ readSession: async () => null }));
import { submitSupport } from "./support.functions";
const make = (consent = "true") => {
  const f = new FormData();
  for (const [k,v] of Object.entries({ requestId: "879e2ff4-6b6f-4dbd-af67-e5f334c41bf7", name: "Анна", phone: "89005551234", category: "malfunction" as const, problem: "Не печатает чек", consent })) f.set(k,v);
  return f;
};
beforeEach(() => { vi.clearAllMocks(); mocks.save.mockResolvedValue("42"); });
describe("Публичная отправка в сервис", () => {
  it("принимает короткую анкету без текстовых подробностей", async () => {
    const data = make(); data.delete("problem"); data.set("category", "new_register");
    expect(await submitSupport({ data })).toEqual({ ok: true, id: "42" });
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ category: "new_register", problem: "Купить новую кассу" }), undefined, undefined);
  });
  it("проверяет согласие на сервере до сохранения", async () => {
    await expect(submitSupport({ data: make("false") })).rejects.toThrow();
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("сохраняет только проверенные имя, телефон и проблему", async () => {
    expect(await submitSupport({ data: make() })).toEqual({ ok: true, id: "42" });
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ name: "Анна", phone: "+79005551234", consent: true }), undefined, undefined);
  });
  it("проверяет содержимое фото, а не только расширение", async () => {
    const f=make(); f.set("photo", new File(["not an image"],"photo.png", { type: "image/png" }));
    await expect(submitSupport({ data: f })).rejects.toThrow("Прикрепите фото");
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("сбой сохранения не выдаёт ложное подтверждение", async () => {
    mocks.save.mockRejectedValue(new Error("offline"));
    expect((await submitSupport({ data: make() })).ok).toBe(false);
  });
});
