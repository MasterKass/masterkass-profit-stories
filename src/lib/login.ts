/** Вход по номеру телефона и SMS-коду. Пока работает демонстрационный режим без настоящего SMS-шлюза. */

export type Role = "director" | "administrator" | "accountant" | "cashier" | "owner" | "partner" | "engineer";

export const ROLE_LABELS: Record<Role, string> = {
  director: "Директор",
  administrator: "Администратор",
  accountant: "Бухгалтер",
  cashier: "Кассир",
  owner: "Хозяин",
  partner: "Партнёр",
  engineer: "Мастер",
};

export const ROLE_ACCESS: Record<Role, string[]> = {
  director: ["Выручка", "Сроки оплат", "Лояльность", "Фонд «Новая касса»", "Утренний PDF-дайджест"],
  administrator: ["Товароучёт и накладные", "Контроль смен и расписания", "Инвентаризация и техкарты", "Регламенты точки"],
  accountant: ["График оплат", "Сроки ФН и подписей", "Документы от Мастер Касс", "Сверка смен", "ИИ-помощник по 54-ФЗ"],
  cashier: ["ИИ-наставник", "Вызов инженера", "Обучение"],
  owner: ["Финансы компании", "Клиенты", "Команда", "База знаний", "Стратегический ИИ"],
  partner: ["Ссылка и QR-код", "Приглашённые клиенты", "Вознаграждения", "Вывод на карту", "Договор и документы"],
  engineer: ["Поиск кассы", "Технический паспорт", "Ресурс ФН и связь", "Журнал выездов"],
};

/** Демонстрационные номера: каждый открывает свою роль. Показываются на экране входа. */
export const DEMO_ACCOUNTS: { phone: string; role: Role }[] = [
  { phone: "+79000000001", role: "director" },
  { phone: "+79000000002", role: "administrator" },
  { phone: "+79000000003", role: "accountant" },
  { phone: "+79000000004", role: "cashier" },
  { phone: "+79000000005", role: "partner" },
  { phone: "+79000000006", role: "engineer" },
];

/** Рабочий номер Дениса и личный номер для запасного входа в «Хозяин». */
export const DENIS_WORK_PHONE = "+79614223383";
export const DENIS_PERSONAL_PHONE = "+79034021777";

/** Скрытый доступ владельцев, включая запасной личный вход Дениса. */
export const OWNER_PHONES: string[] = [DENIS_WORK_PHONE, DENIS_PERSONAL_PHONE, "+79064525200"];

/** Имена владельцев для шапки кабинета: те же номера, что и OWNER_PHONES. */
export const OWNER_NAMES: Record<string, string> = {
  [DENIS_WORK_PHONE]: "Денис Иващенко",
  [DENIS_PERSONAL_PHONE]: "Денис Иващенко",
  "+79064525200": "Анастасия Иващенко",
};

/** Демо-вход в «Хозяин» с кодом 1234, без отправки SMS. */
export const DEMO_OWNER_PHONE = "+79000000007";

/** В предпросмотре Lovable кнопка «Хозяин» открывает настоящий номер владельца, чтобы проверки сохранялись в базе. */
export const PREVIEW_OWNER_PHONE = "+79064525200";

/** Именные кнопки «Хозяин» в предпросмотре: демо-номер → настоящий номер владельца. */
export const PREVIEW_OWNERS = [
  { demo: DEMO_OWNER_PHONE, phone: PREVIEW_OWNER_PHONE, name: "Анастасия" },
  { demo: "+79000000008", phone: DENIS_WORK_PHONE, name: "Денис" },
] as const;

/** Настоящий номер владельца для демо-кнопки или сам номер. */
export function previewOwnerPhone(phone: string): string {
  return PREVIEW_OWNERS.find((o) => o.demo === phone)?.phone ?? phone;
}

export const isPreviewOwnerDemo = (phone: string) => PREVIEW_OWNERS.some((o) => o.demo === phone);

export const DEMO_CODE = "1234";
export const CODE_LENGTH = 4;
export const RESEND_SECONDS = 60;

/** Приводит номер к виду +7XXXXXXXXXX или возвращает null. */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  if (d.length === 11 && /^[78]/.test(d)) return `+7${d.slice(1)}`;
  if (d.length === 10) return `+7${d}`;
  return null;
}

/** Маска ввода: +7 900 000-00-01. */
export function formatPhone(input: string): string {
  let d = input.replace(/\D/g, "");
  // Поле всегда начинается с +7, поэтому первая 7 или 8 — код страны, а не цифра номера.
  if (/^[78]/.test(d)) d = d.slice(1);
  d = d.slice(0, 10);
  if (!d) return "";
  let out = "+7";
  if (d.length) out += " " + d.slice(0, 3);
  if (d.length > 3) out += " " + d.slice(3, 6);
  if (d.length > 6) out += "-" + d.slice(6, 8);
  if (d.length > 8) out += "-" + d.slice(8, 10);
  return out;
}

export function roleForPhone(phone: string): Role | null {
  if (OWNER_PHONES.includes(phone) || isPreviewOwnerDemo(phone)) return "owner";
  return DEMO_ACCOUNTS.find((a) => a.phone === phone)?.role ?? null;
}

export type VerifyResult = { ok: true; role: Role } | { ok: false; error: string };

export function verifyCode(phone: string, code: string): VerifyResult {
  const role = roleForPhone(phone);
  if (!role) return { ok: false, error: "Этот номер пока не подключён к сервису" };
  if (code !== DEMO_CODE) return { ok: false, error: "Код не подошёл. Проверьте цифры из SMS" };
  return { ok: true, role };
}
