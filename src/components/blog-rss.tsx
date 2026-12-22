import { useState } from "react";
import { ArrowUpRight, Copy, Rss } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { SITE_URL } from "@/lib/company";

/** Лента блога открывается окном с крестиком: сам адрес /feed.xml показывает служебный текст без пути назад. */
export function BlogRss() {
  const feedUrl = `${SITE_URL}/feed.xml`;
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  async function copy() {
    try { await navigator.clipboard.writeText(feedUrl); setMessage("Адрес ленты скопирован."); }
    catch { setMessage("Не получилось скопировать само — выделите адрес в поле и скопируйте."); }
  }
  return (
    <>
      <button type="button" className="mk-home-text-link" onClick={() => { setMessage(""); setOpen(true); }}>
        <Rss size={16} aria-hidden="true" /> RSS опубликованных статей
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="mk-doc-dialog max-h-[85vh] max-w-md overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-left text-2xl tracking-[-0.03em]">RSS-лента блога</DialogTitle>
            <DialogDescription className="text-left">
              Лента нужна программам для чтения новостей: добавьте в них этот адрес, и новые статьи будут приходить сами. Читать статьи удобнее на странице блога.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="blog-rss-url">Адрес ленты</Label>
            <Input id="blog-rss-url" readOnly value={feedUrl} onFocus={(e) => e.currentTarget.select()} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={copy}><Copy aria-hidden="true" />Скопировать</Button>
              <Button asChild variant="ghost"><a href="/feed.xml" target="_blank" rel="noopener noreferrer">Открыть в новой вкладке <ArrowUpRight aria-hidden="true" /></a></Button>
            </div>
            {message && <p className="text-sm text-muted-foreground" role="status">{message}</p>}
          </div>
          <button type="button" className="mk-doc-close" onClick={() => setOpen(false)}>Закрыть</button>
        </DialogContent>
      </Dialog>
    </>
  );
}
