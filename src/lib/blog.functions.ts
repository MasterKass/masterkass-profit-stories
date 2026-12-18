import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const getBlogPage = createServerFn({ method: "GET" })
  .inputValidator(z.object({ page: z.number().int().min(1).max(10000) }))
  .handler(async ({ data }) => (await import("./blog.server")).readBlogPage(data.page));
export const getBlogPost = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(160) }))
  .handler(async ({ data }) => (await import("./blog.server")).readBlogPost(data.slug));
