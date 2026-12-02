import { useEffect, useState } from "react";
import { BreakevenInfo } from "@/components/breakeven-info";
import { DEFAULT_COSTS, storeBreakeven, type StoreCosts } from "@/lib/store-breakeven";

const rub = (n: number) => `${Math.round(n).toLocaleString("ru-RU")} ₽`;
const KEY = "mk-store-costs";

// Демо-цифры кофейни по периодам; при подключённой кассе заменятся данными Эвотора.
const PERIODS = {
  today: { label: "Сегодня", revenue: 48650, checks: 73, card: 0.78 },
  yesterday: { label: "Вчера", revenue: 43420, checks: 68, card: 0.75 },
  week: { label: "7 дней", revenue: 312400, checks: 482, card: 0.77 },
  month: { label: "Месяц", revenue: 1240000, checks: 1915, card: 0.76 },
} as const;
type P = keyof typeof PERIODS;

export function useStoreCosts() {
  const [costs, setCosts] = useState<StoreCosts>(DEFAULT_COSTS);
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setCosts({ ...DEFAULT_COSTS, ...JSON.parse(s) }); } catch { /* пусто */ }
    const on = (e: Event) => setCosts((e as CustomEvent<StoreCosts>).detail);
    window.addEventListener(KEY, on);
    return () => window.removeEventListener(KEY, on);
  }, []);
  const save = (c: StoreCosts) => {
    setCosts(c);
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* пусто */ }
    window.dispatchEvent(new CustomEvent(KEY, { detail: c }));
  };
  return [costs, save] as const;
}

export function DirectorFinance({ demo = false, daysInMonth, dayOfMonth, monthRevenue }: { demo?: boolean; daysInMonth: number; dayOfMonth: number; monthRevenue: number }) {
  const [p, setP] = useState<P>("today");
  const [costs, save] = useStoreCosts();
  const [edit, setEdit] = useState(false);
  const d = PERIODS[p];
  const be = storeBreakeven(costs, daysInMonth);
  const pct = be.month ? Math.min(100, Math.round((monthRevenue / be.month) * 100)) : 0;
  const fields: [keyof StoreCosts, string][] = [["rent", "Аренда, ₽/мес"], ["payroll", "Зарплаты, ₽/мес"], ["other", "Налоги, связь, коммуналка, ₽/мес"], ["marginPct", "Средняя наценка (маржа), %"]];
  return (
    <div className="mk-fin">
      {demo && <p className="mk-cab-muted" style={{ margin: "0 1.1rem .5rem" }}>Периоды и выручка месяца пока на примере кофейни: подтянем из кассы следующим шагом. Порог дня в зелёной карточке уже считается по вашей кассе.</p>}
      <div className="mk-fin-tabs" role="tablist">
        {(Object.keys(PERIODS) as P[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={p === k} onClick={() => setP(k)}>{PERIODS[k].label}</button>
        ))}
      </div>
      <dl className="mk-cab-rows">
        <div><dt>Выручка</dt><dd>{rub(d.revenue)}</dd></div>
        <div><dt>Безнал (карты, СБП)</dt><dd>{rub(d.revenue * d.card)}</dd></div>
        <div><dt>Наличные</dt><dd>{rub(d.revenue * (1 - d.card))}</dd></div>
        <div><dt>Чеков · средний чек</dt><dd>{d.checks} · {rub(d.revenue / d.checks)}</dd></div>
      </dl>

      <div className="mk-fin-be">
        <div className="flex items-center justify-between gap-2"><p className="mk-cab-kicker">Точка безубыточности</p><BreakevenInfo /></div>
        {be.month ? (<>
          <p className="mk-fin-be-big">{rub(be.month)} <small>в месяц · {rub(be.day ?? 0)} в день</small></p>
          <div className="mk-fin-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
          <p className="mk-cab-muted">Расходы закрыты на {pct}%{pct >= 100 ? " — дальше чистая прибыль" : ` · осталось ${rub(be.month - monthRevenue)}`} (день {dayOfMonth} из {daysInMonth})</p>
        </>) : <p className="mk-cab-muted">Укажите наценку больше 0%, чтобы посчитать порог.</p>}
        <p className="mk-cab-muted">Постоянные расходы: {rub(be.fixed)} в месяц</p>
        <button type="button" className="mk-cab-fnbtn" onClick={() => setEdit((v) => !v)}>{edit ? "Готово" : "Изменить мои расходы"}</button>
        {edit && (
          <div className="mk-fin-form">
            {fields.map(([k, l]) => (
              <label key={k}>{l}
                <input type="number" inputMode="numeric" min={0} value={costs[k] || ""} onChange={(e) => save({ ...costs, [k]: Number(e.target.value) || 0 })} />
              </label>
            ))}
          </div>
        )}
      </div>

      <dl className="mk-cab-rows">
        <div><dt>Ближайший платёж</dt><dd>ОФД, 1 800 ₽ · 12 ноября</dd></div>
        <div><dt>Фонд «Новая касса»</dt><dd>накоплено 4 500 ₽</dd></div>
      </dl>
    </div>
  );
}
