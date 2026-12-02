import { useState } from "react";
import { Bar, BarChart, Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";

/** Панели разделов пространства «Хозяин»: только реальные данные, до их подключения — нули. Конкуренты — срез рынка. */

type Period = "week" | "month";
type Row = { name: string; cells: string[] };
type Board = {
  kpis: (p: Period) => [string, string][];
  chartTitle: string;
  kind: "bar" | "area";
  series: (p: Period) => { label: string; a: number; b?: number }[];
  legend: [string, string?];
  head: string[];
  rows: Row[];
};

const W = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const M = ["1 нед", "2 нед", "3 нед", "4 нед"];
const zero1 = (p: Period) => (p === "week" ? W : M).map((label) => ({ label, a: 0 }));
const zero2 = (p: Period) => (p === "week" ? W : M).map((label) => ({ label, a: 0, b: 0 }));

const BOARDS: Record<string, Board> = {
  // Реальные показатели: пока нет подключённых платящих клиентов, всё по нулям.
  // Цифры появятся, когда эти данные начнут приходить с сервера (Битрикс24, Эвотор, оплаты Т-Банка).
  Маркетинг: {
    kpis: () => [["Заявки", "0"], ["Конверсия в клиента", "0%"], ["Цена заявки", "0 ₽"]],
    chartTitle: "Заявки по дням",
    kind: "bar",
    series: zero1,
    legend: ["Заявки"],
    head: ["Канал", "Заявки", "Клиенты", "Цена заявки"],
    rows: [],
  },
  Финансы: {
    kpis: () => [["Подписки", "0 ₽"], ["Расходы", "0 ₽"], ["Маржа", "0%"]],
    chartTitle: "Подписки и расходы",
    kind: "area",
    series: zero2,
    legend: ["Подписки, тыс ₽", "Расходы, тыс ₽"],
    head: ["Тариф", "Клиентов", "В месяц", "Доля"],
    rows: [
      { name: "Просто · 1 950 ₽", cells: ["0", "0 ₽", "0%"] },
      { name: "Учёт · 3 850 ₽", cells: ["0", "0 ₽", "0%"] },
      { name: "Контроль · 5 650 ₽", cells: ["0", "0 ₽", "0%"] },
      { name: "Бесплатный период", cells: ["0", "0 ₽", "0%"] },
    ],
  },
  Интеграции: {
    kpis: () => [["Подключено касс", "0"], ["Сбоев обмена", "0"], ["Время ответа", "—"]],
    chartTitle: "Сбои обмена данными",
    kind: "bar",
    series: zero1,
    legend: ["Сбои"],
    head: ["Сервис", "Статус", "Точек", "Последний обмен"],
    rows: [],
  },
  Сотрудники: {
    kpis: () => [["Закрыто обращений", "0"], ["Среднее время", "—"], ["Оценка клиентов", "—"]],
    chartTitle: "Закрыто обращений",
    kind: "bar",
    series: zero1,
    legend: ["Обращения"],
    head: ["Сотрудник", "Роль", "Обращений", "Оценка"],
    rows: [],
  },
  Сервис: {
    kpis: () => [["Мануалов в обучении", "0"], ["Решено ИИ без инженера", "0%"], ["Точность ответов", "—"]],
    chartTitle: "Решено ИИ-сотрудниками",
    kind: "bar",
    series: zero1,
    legend: ["Обращения"],
    head: ["ИИ-сотрудник", "Формат", "Обучение", "Точность"],
    rows: [],
  },
  Биллинг: {
    kpis: () => [["Юнитов потрачено", "0"], ["Токенов", "0"], ["Себестоимость / выручка", "0 / 0 ₽"]],
    chartTitle: "Юниты по дням, все клиенты",
    kind: "area",
    series: zero2,
    legend: ["Юниты, тыс", "Себестоимость, тыс ₽"],
    head: ["Клиент", "Тариф", "Потрачено / включено", "Остаток"],
    rows: [],
  },
  Конкуренты: {
    kpis: (p) => p === "week"
      ? [["Игроков на радаре", "8"], ["Изменений цен", "3"], ["Средний год ТО", "28 400 ₽"]]
      : [["Игроков на радаре", "8"], ["Изменений цен", "11"], ["Средний год ТО", "28 900 ₽"]],
    chartTitle: "Стоимость обслуживания за год, тыс ₽",
    kind: "bar",
    series: () => [
      { label: "МК", a: 23.4 }, { label: "РОКАС", a: 31 }, { label: "Флагман", a: 29.5 },
      { label: "Ф.Торг", a: 27 }, { label: "Гэндальф", a: 33 }, { label: "Слон-Э", a: 26 },
    ],
    legend: ["Год обслуживания"],
    head: ["Компания", "Город", "ТО в месяц", "Замена ФН"],
    rows: [
      { name: "РОКАС", cells: ["Ростов", "от 2 600 ₽", "от 9 500 ₽"] },
      { name: "Флагман", cells: ["Ростов", "от 2 450 ₽", "от 9 900 ₽"] },
      { name: "Формула Торговли", cells: ["Ростов", "от 2 250 ₽", "от 9 200 ₽"] },
      { name: "Гэндальф", cells: ["Ростов", "от 2 750 ₽", "от 10 400 ₽"] },
      { name: "Дельта-Дон", cells: ["Ростов", "от 2 100 ₽", "от 8 900 ₽"] },
      { name: "Вител-Дон", cells: ["Ростов", "от 2 300 ₽", "от 9 300 ₽"] },
      { name: "Слон-Электроникс", cells: ["Краснодар", "от 2 150 ₽", "от 9 000 ₽"] },
      { name: "Технологии Успеха", cells: ["Краснодар", "от 2 400 ₽", "от 9 600 ₽"] },
    ],
  },
};

export function OwnerBoard({ section }: { section: string }) {
  const [period, setPeriod] = useState<Period>("week");
  const [active, setActive] = useState<number | null>(null);
  const b = BOARDS[section];
  if (!b) return null;
  const data = b.series(period);

  return (
    <section className="mk-card mk-own-board" aria-label={`Показатели: ${section}`}>
      <div className="mk-own-board-top">
        <h2>{section}</h2>
        <div className="mk-dg-switch" role="group" aria-label="Период">
          <button type="button" aria-pressed={period === "week"} onClick={() => { setPeriod("week"); setActive(null); }}>Неделя</button>
          <button type="button" aria-pressed={period === "month"} onClick={() => { setPeriod("month"); setActive(null); }}>Месяц</button>
        </div>
      </div>

      <dl className="mk-own-kpis">
        {b.kpis(period).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>

      <p className="mk-own-sub">{b.chartTitle}</p>
      <div className="mk-own-chart">
        <ResponsiveContainer width="100%" height="100%">
          {b.kind === "bar" ? (
            <BarChart data={data} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--mk-border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} allowDecimals={false} />
              <Tooltip cursor={{ fill: "var(--mk-border)" }} formatter={(v) => [v, b.legend[0]]} />
              <Bar dataKey="a" radius={[6, 6, 0, 0]} onClick={(_, i) => setActive(i === active ? null : i)}>
                {data.map((_, i) => <Cell key={i} fill={active === null || active === i ? "var(--mk-chart-1)" : "var(--mk-chart-mute)"} cursor="pointer" />)}
              </Bar>
            </BarChart>
          ) : (
            <AreaChart data={data} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--mk-border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip separator="" formatter={(v) => [v, ""]} />
              <Area dataKey="a" stroke="var(--mk-chart-1)" fill="var(--mk-chart-1)" fillOpacity={0.35} strokeWidth={2} />
              <Area dataKey="b" stroke="var(--mk-chart-2)" fill="var(--mk-chart-2)" fillOpacity={0.25} strokeWidth={2} />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
      <p className="mk-own-legend">
        <span data-c="1">{b.legend[0]}</span>
        {b.legend[1] && <span data-c="2">{b.legend[1]}</span>}
        {active !== null && <em>Выбрано: {data[active]?.label}, {data[active]?.a}</em>}
      </p>

      <div className="mk-own-table-wrap">
        <table className="mk-own-table">
          <thead><tr>{b.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {b.rows.length === 0 && <tr><td colSpan={b.head.length}>Данных пока нет</td></tr>}
            {b.rows.map((r) => (
              <tr key={r.name}><td>{r.name}</td>{r.cells.map((c, i) => <td key={i}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
