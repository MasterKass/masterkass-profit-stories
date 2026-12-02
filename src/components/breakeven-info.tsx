import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";

// Простое объяснение точки безубыточности для владельца малого бизнеса.
export function BreakevenInfo() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="mk-cab-fnbtn" aria-label="Что такое точка безубыточности">Что это и зачем?</button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Точка безубыточности — что это</DialogTitle>
          <DialogDescription>Сумма выручки, после которой бизнес перестаёт работать в минус.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm leading-relaxed">
          <section>
            <h4 className="font-semibold">Простыми словами</h4>
            <p>Каждый месяц вы платите аренду, зарплату и другие обязательные расходы — даже если покупателей нет. Точка безубыточности показывает, сколько нужно продать, чтобы покрыть эти расходы. Всё, что сверху, — ваша прибыль.</p>
          </section>
          <section>
            <h4 className="font-semibold">Как считаем</h4>
            <p>1. Складываем постоянные расходы: аренда + зарплата + прочее.</p>
            <p>2. Берём наценку (маржу) — какая доля с каждого рубля выручки остаётся после оплаты товара.</p>
            <p>3. Делим расходы на маржу: <b>230 000 ₽ ÷ 65% ≈ 353 850 ₽</b> в месяц, это примерно <b>11 800 ₽</b> в день.</p>
          </section>
          <section>
            <h4 className="font-semibold">Чем помогает</h4>
            <p>• Видно с утра, сколько нужно продать сегодня, чтобы не уйти в минус.</p>
            <p>• Понятно, когда месяц «окупился» и началась прибыль.</p>
            <p>• Легко проверить решение: поднять цены, сократить расходы или нанять ещё человека — и сразу увидеть, как сдвинется порог.</p>
            <p>• Ранний сигнал: если порог не проходится несколько дней подряд, пора действовать, а не ждать конца месяца.</p>
          </section>
          <p className="text-muted-foreground">Цифры считаются по расходам, которые вы указали в «Изменить мои расходы». Чем точнее данные — тем точнее порог.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
