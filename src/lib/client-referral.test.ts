import { describe, expect, it } from "vitest";
import { clientIntakeAllowed, matchReferral, mergeReferralSource, referralFromSource, referralSource, referralToken } from "./client-referral";
const denis = { phone: "+79034021777", name: "Денис Иващенко" };
const other = { phone: "+79005551234", name: "Другой мастер" };
describe("Персональная ссылка и самостоятельное обращение", () => {
  it("не содержит номер мастера и определяется только активным мастером", async () => {
    const token = await referralToken("test-secret", denis.phone);
    expect(token).not.toContain("79034021777");
    expect(await matchReferral("test-secret", token, [denis])).toEqual(denis);
    expect(await matchReferral("test-secret", token, [other])).toBeNull();
  });
  it("отклоняет подмену, чужой секрет и телефон вместо метки", async () => {
    const token = await referralToken("test-secret", denis.phone);
    expect(await matchReferral("other-secret", token, [denis])).toBeNull();
    expect(await matchReferral("test-secret", `${token.slice(0, -1)}${token.endsWith("0") ? "1" : "0"}`, [denis])).toBeNull();
    expect(await matchReferral("test-secret", denis.phone, [denis])).toBeNull();
  });
  it("повторное обращение не меняет мастера, который привёл клиента", () => {
    const first = referralSource(denis);
    expect(referralFromSource(mergeReferralSource(first, referralSource(other)))).toEqual(denis);
    expect(referralFromSource(mergeReferralSource("site", first))).toEqual(denis);
    expect(mergeReferralSource(first, "self")).toBe(first);
  });
  it("запрещает мастеру и хозяину подавать заявку за клиента", () => {
    expect(clientIntakeAllowed("engineer")).toBe(false);
    expect(clientIntakeAllowed("owner")).toBe(false);
    expect(clientIntakeAllowed(undefined)).toBe(true);
    expect(clientIntakeAllowed("director")).toBe(true);
  });
});
