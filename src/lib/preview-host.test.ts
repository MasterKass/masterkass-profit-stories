import { describe, expect, it } from "vitest";
import { isPreviewHost } from "./preview-host";

describe("isPreviewHost", () => {
  it("демо разрешено в предпросмотре Lovable", () => {
    expect(isPreviewHost("id-preview--6cb982d2-0ea7-44fd-a6b9-6f2fb8e3fd0d.lovable.app")).toBe(true);
    expect(isPreviewHost("6cb982d2-0ea7-44fd-a6b9-6f2fb8e3fd0d.lovableproject.com")).toBe(true);
  });
  it("демо запрещено на боевом сайте", () => {
    expect(isPreviewHost("xn--e1aybc.xn--80aaouh0afeae.xn--p1ai")).toBe(false);
    expect(isPreviewHost("masterkass-profit-stories.lovable.app")).toBe(false);
    expect(isPreviewHost("127.0.0.1:3000")).toBe(false);
    expect(isPreviewHost("")).toBe(false);
  });
});
