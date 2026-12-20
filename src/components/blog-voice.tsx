import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, Square } from "lucide-react";
import { Button } from "./ui/button";
import { MAX_VOICE_SECONDS, voiceFileSchema } from "@/lib/blog-voice";
import { transcribeBlogStory } from "@/lib/blog-topics.functions";

export function BlogVoice({ onText, onBusy, disabled = false }: { onText: (text: string) => void; onBusy: (busy: boolean) => void; disabled?: boolean }) {
  const transcribe = useServerFn(transcribeBlogStory);
  const [phase, setPhase] = useState<"idle" | "permission" | "recording" | "transcribing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);
  const callbacks = useRef({ onText, onBusy });
  callbacks.current = { onText, onBusy };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      callbacks.current.onBusy(false);
    };
  }, []);
  useEffect(() => {
    if (!audio) { setAudioUrl(""); return; }
    const url = URL.createObjectURL(audio);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audio]);
  useEffect(() => {
    if (phase !== "recording") return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_VOICE_SECONDS && recorder.current?.state === "recording") recorder.current.stop();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  function finish() {
    busy.current = false;
    callbacks.current.onBusy(false);
    if (mounted.current) setPhase("idle");
  }
  async function recognize(blob: Blob) {
    const parsed = voiceFileSchema.safeParse(blob);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Проверьте запись"); finish(); return; }
    setPhase("transcribing"); setError("");
    const form = new FormData();
    const extension = blob.type.startsWith("audio/mp4") ? "mp4" : blob.type.startsWith("audio/ogg") ? "ogg" : "webm";
    form.set("audio", blob, `story.${extension}`);
    try {
      const result = await transcribe({ data: form });
      if (!mounted.current) return;
      if (result.error) setError(result.error);
      else {
        callbacks.current.onText(result.text);
        setAudio(null);
        setMessage("Текст добавлен в рассказ. Проверьте его и нажмите «Сохранить».");
      }
    } catch {
      if (mounted.current) setError("Не удалось распознать запись. Прослушайте её или повторите распознавание.");
    } finally { finish(); }
  }
  async function start() {
    if (busy.current || disabled) return;
    setError(""); setMessage("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("В этом браузере запись недоступна. Откройте сайт в Chrome или Safari и разрешите микрофон."); return;
    }
    busy.current = true; callbacks.current.onBusy(true); setPhase("permission");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { media.getTracks().forEach((t) => t.stop()); return; }
      stream.current = media;
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      recorder.current = rec;
      const chunks: Blob[] = [];
      let failed = false;
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onerror = () => { failed = true; setError("Запись прервалась. Попробуйте записать ещё раз."); media.getTracks().forEach((t) => t.stop()); finish(); };
      rec.onstop = () => {
        media.getTracks().forEach((t) => t.stop());
        if (!mounted.current || failed) return;
        const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
        setAudio(blob);
        void recognize(blob);
      };
      rec.start(1000); setSeconds(0); setAudio(null); setPhase("recording");
    } catch {
      stream.current?.getTracks().forEach((t) => t.stop());
      if (mounted.current) setError("Не удалось включить микрофон. Разрешите доступ к нему в настройках браузера.");
      finish();
    }
  }
  return (
    <div className="mk-blogtab-field">
      {phase === "recording"
        ? <Button type="button" variant="outline" onClick={() => { if (recorder.current?.state === "recording") recorder.current.stop(); }}><Square aria-hidden="true" />Остановить и распознать</Button>
        : <Button type="button" variant="outline" disabled={phase !== "idle" || disabled} onClick={() => void start()}><Mic aria-hidden="true" />{phase === "transcribing" ? "Распознаём запись…" : phase === "permission" ? "Включаем микрофон…" : "Записать голосом"}</Button>}
      {phase === "recording" && <p role="status">Идёт запись: {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} · до 5 минут</p>}
      {audioUrl && phase === "idle" && <><audio controls src={audioUrl} aria-label="Запись рассказа" /><Button type="button" variant="outline" disabled={disabled} onClick={() => { if (audio && !busy.current) { busy.current = true; callbacks.current.onBusy(true); void recognize(audio); } }}>Повторить распознавание</Button></>}
      {error && <p role="alert" className="mk-staff-error">{error}</p>}
      {message && <p role="status" className="mk-staff-message">{message}</p>}
    </div>
  );
}