import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Store } from "lucide-react";
import { myPoints } from "@/lib/points.functions";
import type { LinkState } from "@/lib/points";

type Pt = { id: string; clientPhone: string; name: string; address: string | null; state: LinkState; devices: { name: string | null; model: string | null; serial: string | null }[] };
const fmt = (p: string) => p.length === 11 ? `+7 ${p.slice(1, 4)} ${p.slice(4, 7)}-${p.slice(7, 9)}-${p.slice(9)}` : p;

/** Existing points remain visible; staff cannot create or claim clients here. */
export function ConnectPoint() {
  const list = useServerFn(myPoints);
  const [points, setPoints] = useState<Pt[]>([]);
  useEffect(() => { void list().then((r) => { if (r.ok) setPoints(r.points); }).catch(() => {}); }, [list]);
  if (!points.length) return null;
  return <section className="mk-card mk-acc-block mk-cp" aria-label="Подключённые точки и кассы">
    <p className="mk-cab-kicker"><Store size={14} aria-hidden="true" />Подключённые точки и кассы</p>
    <ul className="mk-cp-list">{points.slice(0, 5).map((p) => <li key={p.id}>
      <span className="mk-eng-dot" data-tone={p.state === "connected" ? "ok" : "warn"} aria-hidden="true" />
      <span className="mk-acc-name">{p.name}<small>{fmt(p.clientPhone)}{p.address ? ` · ${p.address}` : ""} · {p.state === "connected" ? "касса подключена" : "ждём установку приложения"}</small>
        {p.devices.map((d, i) => <small key={i}>{[d.model ? `Эвотор ${d.model}`.replace(/^Эвотор Эвотор/, "Эвотор") : "Касса", d.serial ? `№ ${d.serial}` : "", d.name ?? ""].filter(Boolean).join(" · ")}</small>)}
        {p.state === "connected" && p.devices.length === 0 && <small>Эвотор ещё не прислал список касс этого клиента</small>}
      </span>
    </li>)}</ul>
  </section>;
}
