import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const robots = readFileSync(join(process.cwd(), "public/robots.txt"), "utf8");

const disallow = robots
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line.startsWith("Disallow:"))
  .map((line) => line.slice("Disallow:".length).trim())
  .filter(Boolean);

function isBlocked(path: string): boolean {
  return disallow.some((rule) =>
    rule.endsWith("$") ? path === rule.slice(0, -1) : path.startsWith(rule),
  );
}

describe("robots.txt", () => {
  it("не прячет публичную страницу партнёрской программы", () => {
    expect(isBlocked("/partners")).toBe(false);
  });

  it("прячет личный кабинет партнёра и его разделы", () => {
    expect(isBlocked("/partner")).toBe(true);
    expect(isBlocked("/partner/deals")).toBe(true);
  });

  it("прячет остальные служебные разделы", () => {
    for (const path of ["/owner", "/cabinet", "/cashier", "/api/evotor/receipts"]) {
      expect(isBlocked(path)).toBe(true);
    }
  });

  it("оставляет открытыми публичные страницы", () => {
    for (const path of ["/", "/service", "/loyalty", "/privacy"]) {
      expect(isBlocked(path)).toBe(false);
    }
  });
});
