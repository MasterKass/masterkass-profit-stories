import { describe, expect, it } from "vitest";
import { installPlatform } from "./app-install";

describe("phone installation instructions", () => {
  it("uses the iPhone instructions on iPhone", () => {
    expect(installPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe("ios");
  });
  it("recognizes iPadOS desktop identification", () => {
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", 5)).toBe("ios");
  });
  it("uses browser-menu instructions on HONOR Android", () => {
    expect(installPlatform("Mozilla/5.0 (Linux; Android 10; HONOR 10X Lite) YaBrowser", 5)).toBe("other");
  });
  it("does not mistake a Mac for an iPad", () => {
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", 0)).toBe("other");
  });
});