// Работа помощника с базой знаний: что искать, как показать найденное нейросети и какие картинки можно вернуть клиенту.
export type KbChunk = { id: string; topic: number; official: boolean; title: string; source_url: string; part: number; body: string };
export type KbImage = { url: string; alt: string };
export type AnswerBlock = { kind: "text"; text: string } | { kind: "image"; url: string; alt: string };

export const KB_QUERY_CHARS = 1500;
export const KB_CONTEXT_CHARS = 14000;
const IMAGE = /!\[([^\]\n]*)\]\(([^)\s]+)\)/g;
const TOKEN = /\[Картинка\s*(\d{1,3})\]/gi;
// Картинки берём только с сайтов, с которых собрана база знаний.
const HOSTS = ["support.evotor.ru", "chat-support.evotor.ru", "evo-store.ru", "dev.rutoken.ru", "el8afj1hku.a.trbcdn.net", "85e36642-4e6f-429e-8d45-ee6ec700d940.selstorage.ru"];

export function isKbImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (HOSTS.includes(u.hostname) || u.hostname.endsWith(".googleusercontent.com"));
  } catch { return false; }
}

/** Поиск идёт по последним словам клиента и тексту с его фото: модель кассы и код ошибки часто приходят разными сообщениями. */
export function kbQuery(messages: Array<{ role: "user" | "assistant"; content: string }>): string {
  return messages.filter((m) => m.role === "user").slice(-3).reverse().map((m) => m.content).join("\n").slice(0, KB_QUERY_CHARS);
}

/** Собирает найденные части в текст для нейросети. Адреса картинок заменяются короткими метками, чтобы она не могла их исказить. */
export function kbContext(chunks: KbChunk[]): { text: string; images: KbImage[] } {
  const order = [...new Set(chunks.map((c) => c.source_url))];
  const sorted = [...chunks].sort((a, b) => order.indexOf(a.source_url) - order.indexOf(b.source_url) || a.part - b.part);
  const images: KbImage[] = [];
  const parts: string[] = [];
  let size = 0;
  for (const c of sorted) {
    if (size + c.body.length > KB_CONTEXT_CHARS && parts.length) break;
    const body = c.body.replace(IMAGE, (_, alt: string, url: string) => {
      if (!isKbImageUrl(url)) return "";
      images.push({ url, alt: alt.trim() || "Иллюстрация" });
      return `[Картинка ${images.length}]`;
    });
    const origin = c.official ? "официальная база Эвотора" : "дополнение сервисного центра, неофициальный источник";
    parts.push(`=== Фрагмент ${parts.length + 1}: статья «${c.title}», часть ${c.part} (${origin}) ===\n${body}`);
    size += c.body.length;
  }
  return { text: parts.join("\n\n"), images };
}

/** Превращает метки в картинки и убирает всё, чего не было в найденных фрагментах или в прошлых ответах помощника. */
export function resolveImages(answer: string, images: KbImage[], history: string[] = []): string {
  const known = new Set(images.map((i) => i.url));
  for (const text of history) for (const m of text.matchAll(IMAGE)) if (m[2] && isKbImageUrl(m[2])) known.add(m[2]);
  return answer
    .replace(IMAGE, (all, _alt: string, url: string) => (known.has(url) ? all : ""))
    .replace(TOKEN, (_, n: string) => {
      const image = images[Number(n) - 1];
      return image ? `\n![${image.alt}](${image.url})\n` : "";
    })
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Делит ответ на текст и картинки для показа в чате. */
export function answerBlocks(text: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = [];
  let last = 0;
  const push = (t: string) => { const v = t.trim(); if (v) blocks.push({ kind: "text", text: v }); };
  for (const m of text.matchAll(IMAGE)) {
    push(text.slice(last, m.index));
    if (m[2] && isKbImageUrl(m[2])) blocks.push({ kind: "image", url: m[2], alt: m[1]?.trim() || "Иллюстрация" });
    last = m.index + m[0].length;
  }
  push(text.slice(last));
  return blocks;
}
