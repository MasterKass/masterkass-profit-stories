import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (value: unknown): unknown => value;
  const builder = {
    inputValidator: (fn: (value: unknown) => unknown) => { validate = fn; return builder; },
    handler: (fn: (input: { data: unknown }) => unknown) => (input: { data: unknown }) => fn({ data: validate(input.data) }),
  };
  return builder;
} }));
vi.mock("./tasks.server", () => ({ addTask: mocks.add }));
import { submitServiceRequest } from "./request.functions";
import { submitInstallRequest } from "./install-request.functions";
import { submitPartnerLead } from "./partner-lead.functions";

beforeEach(() => { vi.clearAllMocks(); mocks.add.mockResolvedValue({ ok: true, id: "42" }); });
const contact = { name: "Анна", phone: "+79005551234", email: "anna@example.com", consent: true };
it.each([
  ["подключение", submitServiceRequest],
  ["установка", submitInstallRequest],
  ["партнёрская программа", submitPartnerLead],
])("%s: заполненная ловушка не создаёт заявку", async (_name, submit) => {
  expect((await submit({ data: { ...contact, company: "spam" } })).ok).toBe(true);
  expect(mocks.add).not.toHaveBeenCalled();
});
it.each([
  ["подключение", submitServiceRequest],
  ["установка", submitInstallRequest],
  ["партнёрская программа", submitPartnerLead],
])("%s: пустая ловушка пропускает настоящую заявку", async (_name, submit) => {
  expect((await submit({ data: { ...contact, company: "" } })).ok).toBe(true);
  expect(mocks.add).toHaveBeenCalledTimes(1);
});