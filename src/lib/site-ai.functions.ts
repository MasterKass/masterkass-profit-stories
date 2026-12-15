import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { siteAiInput } from "./site-ai";
import { answerSiteAi } from "./site-ai.server";

// Public visitor feature: no client/account data or privileged tools are exposed.
export const askSiteAi = createServerFn({ method: "POST" })
  .inputValidator((data) => siteAiInput.parse(data))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    return answerSiteAi(data);
  });
