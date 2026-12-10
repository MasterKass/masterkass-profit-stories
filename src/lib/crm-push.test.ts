import { describe, expect, it } from "vitest";
import { validPushEndpoint, taskPushUrl } from "./crm-push";
describe("адреса push", () => {
  it("принимает адреса браузерных служб", () => {
    for (const url of ["https://fcm.googleapis.com/fcm/send/1", "https://updates.push.services.mozilla.com/wpush/v2/1", "https://web.push.apple.com/Q1"]) expect(validPushEndpoint(url)).toBe(true);
  });
  it("запрещает внутренние адреса, HTTP и поддельные домены", () => {
    for (const url of ["http://fcm.googleapis.com/1", "https://127.0.0.1/", "https://fcm.googleapis.com.evil.test/", "https://fcm.googleapis.com:444/", "https://user:pass@fcm.googleapis.com/1"]) expect(validPushEndpoint(url)).toBe(false);
  });
  it("открывает конкретную задачу после push", () => {
    expect(taskPushUrl("123")).toBe("/engineer?task=123");
  });
});