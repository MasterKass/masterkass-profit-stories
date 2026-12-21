import type { BoardTask, TaskEvent } from "@/lib/task-board";

/** Uses existing descriptions and recorded notes only; an AI badge requires known authorship. */
export function TaskNarrative({ task, events = [], confirmedNote }: {
  task: BoardTask;
  events?: TaskEvent[];
  confirmedNote?: string;
}) {
  const recorded = events.find((event) => event.text.startsWith("Сделано: "));
  const text = confirmedNote || recorded?.text.slice("Сделано: ".length) || task.doneNote || task.description || task.title;
  const ai = Boolean(confirmedNote || (recorded && /AI|ИИ/i.test(recorded.by ?? "")));
  // Тема уже показана отдельной строкой: одинаковый текст второй раз не выводим.
  if (!ai && text.trim().toLowerCase() === task.title.trim().toLowerCase()) return null;
  return (
    <span className="mk-crm-narrative">
      {ai && <span className="mk-crm-author" title="Подготовлено AI-помощником" aria-label="Подготовлено AI-помощником">AI</span>}
      <span className="mk-crm-narrative-text">{text}</span>
    </span>
  );
}