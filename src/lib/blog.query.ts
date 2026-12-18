import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { getBlogPage, getBlogPost } from "./blog.functions";
export const blogPageOptions = (page = 1) => queryOptions({ queryKey: ["blog", "list", page], queryFn: () => getBlogPage({ data: { page } }), staleTime: 60_000 });
export const blogPostOptions = (slug: string) => queryOptions({ queryKey: ["blog", "post", slug], queryFn: async () => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw notFound();
  const post = await getBlogPost({ data: { slug } });
  if (!post) throw notFound();
  return post;
}, staleTime: 60_000 });
