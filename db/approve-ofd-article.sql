-- Переводит первую статью блога в статус утверждённой.
-- Плашка «Редакционный черновик» скрывается, статья допускается в sitemap и RSS.
UPDATE public.mk_blog_posts
SET reviewed = true, updated_at = now()
WHERE slug = 'cheki-ne-uhodyat-v-ofd';
