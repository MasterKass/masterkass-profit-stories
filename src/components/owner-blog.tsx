import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Copy, Plus } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { TOPIC_STATUSES, newTopicSchema, topicBrief, topicSchema, topicStatusLabel, type BlogTopic, type TopicStatus } from "@/lib/blog-topics";
import { addBlogTopic, deleteBlogTopic, listBlogTopics, saveBlogTopic } from "@/lib/blog-topics.functions";
import { BlogVoice } from "./blog-voice";
import { appendStory } from "@/lib/blog-voice";
import { blogPageOptions } from "@/lib/blog.query";
import { DZEN_CHANNEL_URL, DZEN_MIN_ITEMS } from "@/lib/blog";
import { SITE_URL } from "@/lib/company";

const KEY = ["owner-blog-topics"];

/** Редакция блога в «Хозяине»: темы, рассказ автора и передача в Lovable, где собирается сама статья. */
export function OwnerBlog() {
  const load = useServerFn(listBlogTopics);
  const add = useServerFn(addBlogTopic);
  const queryClient = useQueryClient();
  const { data: topics, isError, isPending } = useQuery({ queryKey: KEY, queryFn: () => load() });
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const create = useMutation({
    mutationFn: (value: string) => add({ data: { title: value } }),
    onSuccess: async (topic) => { setTitle(""); setOpenId(topic.id); await queryClient.invalidateQueries({ queryKey: KEY }); },
    onError: () => setError("Не удалось сохранить тему. Попробуйте ещё раз."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (create.isPending) return;
    setError("");
    const parsed = newTopicSchema.safeParse({ title });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте тему"); return; }
    create.mutate(parsed.data.title);
  }

  return (
    <section className="mk-card mk-own-files mk-blogtab" aria-labelledby="blogtab-title">
      <h2 id="blogtab-title" className="text-lg font-semibold">Блог: темы и рассказы</h2>
      <ol className="mk-blogtab-steps">
        <li>Запишите тему — одной строкой, как только случай вспомнился.</li>
        <li>Денис рассказывает случай: нажимает «Записать голосом» или пишет текстом.</li>
        <li>«Скопировать для Lovable» — вставьте текст в чат Lovable, там соберётся статья.</li>
        <li>Анастасия проверяет, Денис утверждает — статья появляется на сайте.</li>
      </ol>

      <form className="mk-blogtab-new" onSubmit={submit}>
        <Label htmlFor="blogtab-new">Новая тема</Label>
        <div>
          <Input id="blogtab-new" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <Button type="submit" disabled={create.isPending}><Plus aria-hidden="true" />Добавить тему</Button>
        </div>
        {error && <p className="mk-staff-error" role="alert">{error}</p>}
      </form>

      {isPending && <p className="mk-staff-empty">Загружаем темы…</p>}
      {isError && <p className="mk-staff-error" role="alert">Не удалось загрузить темы. Обновите страницу или войдите заново.</p>}
      {topics && topics.length === 0 && <p className="mk-staff-empty">Тем пока нет. Добавьте первую — хватит одной строки.</p>}
      {topics && topics.length > 0 && (
        <ul className="mk-blogtab-list">
          {topics.map((topic) => {
            const open = openId === topic.id;
            return (
              <li key={topic.id}>
                <button type="button" className="mk-blogtab-row" aria-expanded={open} onClick={() => setOpenId(open ? null : topic.id)}>
                  <b>{topic.title}</b>
                  <span data-status={topic.status}>{topicStatusLabel(topic.status)}</span>
                  <ChevronDown aria-hidden="true" />
                </button>
                {open && <TopicEditor key={`${topic.id}-${topic.updatedAt}`} topic={topic} onDeleted={() => setOpenId(null)} />}
              </li>
            );
          })}
        </ul>
      )}
      <DzenFeed />
    </section>
  );
}

/** Адрес ленты для канала в Дзене и условия, при которых Дзен её принимает. */
function DzenFeed() {
  const feedUrl = `${SITE_URL}/dzen.xml`;
  const { data } = useQuery(blogPageOptions(1));
  const [message, setMessage] = useState("");
  const approved = data ? data.posts.filter((p) => p.reviewed).length : null;
  async function copy() {
    try { await navigator.clipboard.writeText(feedUrl); setMessage("Адрес ленты скопирован."); }
    catch { setMessage("Не получилось скопировать само — выделите адрес в поле и скопируйте."); }
  }
  return (
    <div className="mk-blogtab-dzen" aria-labelledby="blogtab-dzen-title">
      <h3 id="blogtab-dzen-title" className="text-base font-semibold">Лента для Дзена</h3>
      <p>Утверждённые статьи попадают в ленту сами, целиком и со ссылкой на сайт. Канал: <a href={DZEN_CHANNEL_URL} target="_blank" rel="noopener noreferrer">dzen.ru/masterkass</a>.</p>
      <div className="mk-blogtab-field">
        <Label htmlFor="blogtab-dzen-url">Адрес ленты</Label>
        <div className="mk-blogtab-dzen-row">
          <Input id="blogtab-dzen-url" readOnly value={feedUrl} onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" variant="outline" onClick={copy}><Copy aria-hidden="true" />Скопировать</Button>
        </div>
      </div>
      {message && <p className="mk-staff-message" role="status">{message}</p>}
      <p><b>Что нужно Дзену, чтобы принять ленту</b></p>
      <ul>
        <li>На канале не меньше 10 подписчиков.</li>
        <li>В ленте не меньше {DZEN_MIN_ITEMS} статей при первом подключении{approved !== null && <> — сейчас утверждено: {approved}{data?.hasMore ? "+" : ""}</>}.</li>
        <li>На сайте не меньше 3 новых статей за последний месяц.</li>
        <li>Адрес сайта латиницей: адреса в зоне .рф Дзен не подключает.</li>
      </ul>
      <p>Подключение: Студия Дзена → Настройки → Свой сайт → подтвердить сайт → «Настроить трансляцию материалов сайта в Дзен» → вставить адрес ленты.</p>
    </div>
  );
}

function TopicEditor({ topic, onDeleted }: { topic: BlogTopic; onDeleted: () => void }) {
  const save = useServerFn(saveBlogTopic);
  const remove = useServerFn(deleteBlogTopic);
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(topic.title);
  const [notes, setNotes] = useState(topic.notes);
  const [status, setStatus] = useState<TopicStatus>(topic.status);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const saving = useMutation({
    mutationFn: (input: { id: number; title: string; notes: string; status: TopicStatus }) => save({ data: input }),
    onSuccess: async (result) => {
      if (!result.topic) { setError("Этой темы уже нет — возможно, её удалили."); }
      else setMessage("Сохранено.");
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError: () => setError("Не удалось сохранить. Текст остался на экране — попробуйте ещё раз."),
  });
  const deleting = useMutation({
    mutationFn: () => remove({ data: { id: topic.id } }),
    onSuccess: async () => { onDeleted(); await queryClient.invalidateQueries({ queryKey: KEY }); },
    onError: () => setError("Не удалось удалить тему. Попробуйте ещё раз."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving.isPending || voiceBusy) return;
    setError(""); setMessage("");
    const parsed = topicSchema.safeParse({ id: topic.id, title, notes, status });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте поля"); return; }
    saving.mutate(parsed.data);
  }

  async function copy() {
    setError(""); setMessage("");
    const text = topicBrief({ title, notes });
    try {
      await navigator.clipboard.writeText(text);
      setManual("");
      setMessage("Скопировано. Откройте Lovable и вставьте текст в чат.");
    } catch {
      setManual(text);
    }
  }

  const base = `blogtab-${topic.id}`;
  return (
    <form className="mk-blogtab-editor" onSubmit={submit}>
      <div className="mk-blogtab-field">
        <Label htmlFor={`${base}-title`}>Тема</Label>
        <Input id={`${base}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      </div>
      <div className="mk-blogtab-field">
        <Label htmlFor={`${base}-notes`}>Рассказ Дениса</Label>
        <Textarea id={`${base}-notes`} value={notes} onChange={(e) => setNotes(e.target.value)} rows={8} maxLength={8000} />
        <BlogVoice onText={(text) => { setNotes((current) => appendStory(current, text)); setMessage(""); }} onBusy={setVoiceBusy} disabled={saving.isPending || deleting.isPending} />
      </div>
      <div className="mk-blogtab-field">
        <Label htmlFor={`${base}-status`}>Статус</Label>
        <Select value={status} onValueChange={(v) => setStatus(v as TopicStatus)}>
          <SelectTrigger id={`${base}-status`}><SelectValue /></SelectTrigger>
          <SelectContent>{TOPIC_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="mk-blogtab-actions">
        <Button type="submit" disabled={saving.isPending || voiceBusy}>Сохранить</Button>
        <Button type="button" variant="outline" onClick={copy} disabled={voiceBusy}><Copy aria-hidden="true" />Скопировать для Lovable</Button>
        {confirmDelete
          ? <Button type="button" variant="destructive" disabled={deleting.isPending || voiceBusy} onClick={() => deleting.mutate()}>Точно удалить</Button>
          : <Button type="button" variant="ghost" disabled={voiceBusy} onClick={() => setConfirmDelete(true)}>Удалить</Button>}
      </div>
      {message && <p className="mk-staff-message" role="status">{message}</p>}
      {error && <p className="mk-staff-error" role="alert">{error}</p>}
      {manual && (
        <div className="mk-blogtab-field">
          <Label htmlFor={`${base}-manual`}>Не получилось скопировать само — выделите и скопируйте этот текст</Label>
          <Textarea id={`${base}-manual`} readOnly value={manual} rows={8} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
    </form>
  );
}
