import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { companyJsonLd, REQUISITES, SITE_URL } from "./company";
import { SERVICE_TARIFFS } from "./tariffs";

const read = (file: string) => readFileSync(join(process.cwd(), "public", file), "utf8");

describe("паспорт сервиса для поисковиков и нейросетей", () => {
  it("llms.txt называет каждый тариф с его действующей ценой", () => {
    const llms = read("llms.txt");
    for (const t of SERVICE_TARIFFS) expect(llms).toContain(`«${t.name}» — ${t.price} ₽`);
  });

  it("llms.txt и разметка дают один телефон, ИНН и ростовский адрес", () => {
    const llms = read("llms.txt");
    const ld = companyJsonLd();
    expect(llms).toContain(REQUISITES.phoneShown);
    expect(llms).toContain(REQUISITES.inn);
    expect(ld.telephone).toBe("+79614223383");
    expect(ld.taxID).toBe("616843619334");
    expect(ld.address.addressLocality).toBe("Ростов-на-Дону");
  });

  it("разметка отдаёт цены тарифов числом в рублях", () => {
    expect(companyJsonLd().makesOffer.map((o) => o.price)).toEqual(["1950", "3850", "5650"]);
  });

  it("график работы — круглосуточно, все семь дней", () => {
    const hours = companyJsonLd().openingHoursSpecification;
    expect(hours.dayOfWeek).toHaveLength(7);
    expect([hours.opens, hours.closes]).toEqual(["00:00", "23:59"]);
    expect(read("llms.txt")).toContain("круглосуточно, 24/7");
  });

  it("robots.txt ведёт на карту живого сайта", () => {
    expect(read("robots.txt")).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
});
