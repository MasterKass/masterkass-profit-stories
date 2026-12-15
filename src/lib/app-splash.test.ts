import { describe, expect, it } from "vitest";

import { SPLASH_CALM_TICKS, SPLASH_MAX_MS, SPLASH_MIN_MS, splashCanLeave } from "./app-splash";

describe("splashCanLeave", () => {
  it("stays while the animation has not finished, even if the screen is loaded", () => {
    expect(splashCanLeave(SPLASH_MIN_MS - 1, SPLASH_CALM_TICKS)).toBe(false);
  });
  it("stays while the screen is still loading", () => {
    expect(splashCanLeave(SPLASH_MIN_MS + 2000, 0)).toBe(false);
    expect(splashCanLeave(SPLASH_MIN_MS + 2000, SPLASH_CALM_TICKS - 1)).toBe(false);
  });
  it("leaves once the animation played and the screen is loaded", () => {
    expect(splashCanLeave(SPLASH_MIN_MS, SPLASH_CALM_TICKS)).toBe(true);
  });
  it("leaves at the cap even if loading never ends", () => {
    expect(splashCanLeave(SPLASH_MAX_MS, 0)).toBe(true);
  });
});
