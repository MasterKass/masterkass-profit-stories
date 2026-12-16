import { describe, expect, it } from "vitest";
import { chromeInstallLink, installMode, installPlatform, shortcutBrowserName } from "./app-install";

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
describe("easiest way to install on each phone", () => {
  const samsung = "Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko)";
  it("hands Yandex Browser on Android over to Chrome, because it only saves a shortcut", () => {
    const ua = `${samsung} Chrome/126.0.0.0 YaBrowser/24.7.0 Mobile Safari/537.36`;
    expect(installMode(ua, 5)).toBe("handoff");
    expect(shortcutBrowserName(ua)).toBe("Яндекс Браузер");
  });
  it("hands a messenger's built-in browser over to Chrome", () => {
    expect(installMode("Mozilla/5.0 (Linux; Android 14; SM-S928B; wv) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36", 5)).toBe("handoff");
  });
  it("installs directly in Chrome and Samsung Internet", () => {
    expect(installMode(`${samsung} Chrome/126.0.0.0 Mobile Safari/537.36`, 5)).toBe("android");
    expect(installMode(`${samsung} SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36`, 5)).toBe("android");
  });
  it("keeps iPhone and computer instructions", () => {
    expect(installMode("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) YaBrowser", 5)).toBe("ios");
    expect(installMode("Mozilla/5.0 (Windows NT 10.0; Win64; x64) YaBrowser/24.7", 0)).toBe("other");
  });
  it("opens the installation page in Chrome and falls back to the same page", () => {
    expect(chromeInstallLink("xn--80aaouh0afeae.xn--p1ai")).toBe(
      "intent://xn--80aaouh0afeae.xn--p1ai/install#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fxn--80aaouh0afeae.xn--p1ai%2Finstall;end",
    );
  });
});
