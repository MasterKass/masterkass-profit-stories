import { describe, expect, it } from "vitest";
import { clientIntakeAllowed, matchReferral, mergeReferralSource, openReferral, REFERRAL_TOKEN, referralFromSource, referralNote, referralSource, referralToken, referrerLabel, sealReferral } from "./client-referral";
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
describe("Ссылка партнёра", () => {
  const partner = { phone: "+79005557788", name: "Елена Иванова", kind: "partner" as const };
  it("не привязана к списку мастеров, постоянна и не показывает телефон", async () => {
    const token = await sealReferral("test-secret", "partner", partner.phone);
    expect(token).toMatch(REFERRAL_TOKEN);
    expect(token).not.toContain("9005557788");
    expect(await sealReferral("test-secret", "partner", partner.phone)).toBe(token);
    expect(await openReferral("test-secret", token)).toEqual({ kind: "partner", phone: partner.phone });
  });
  it("отклоняет подмену и чужой секрет", async () => {
    const token = await sealReferral("test-secret", "partner", partner.phone);
    expect(await openReferral("other-secret", token)).toBeNull();
    expect(await openReferral("test-secret", `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`)).toBeNull();
    expect(await openReferral("test-secret", "a".repeat(64))).toBeNull();
  });
  it("в карточке клиента видно, что привёл партнёр, а не мастер", () => {
    expect(referralFromSource(referralSource(partner))).toEqual(partner);
    expect(referrerLabel(partner)).toBe("партнёр Елена Иванова");
    expect(referrerLabel(denis)).toBe("мастер Денис Иващенко");
    expect(referralNote(partner)).toBe("По персональной ссылке партнёра: Елена Иванова.");
  });
  it("партнёр не отправляет запрос по приглашению за клиента, но может обратиться сам", () => {
    expect(clientIntakeAllowed("partner", true)).toBe(false);
    expect(clientIntakeAllowed("partner")).toBe(true);
    expect(clientIntakeAllowed(undefined, true)).toBe(true);
  });
});
