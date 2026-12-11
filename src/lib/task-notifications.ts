import { canonPhone, nextActionState, taskNeedsMaster, type BoardTask } from "./task-board";

export type TaskNotice = { id: string; taskId: string; kind: "assigned" | "overdue"; at: string };
/** Only assigned active tasks belong in a master's inbox; owners monitor all assigned tasks. */
export function taskNotices(tasks: BoardTask[], phone: string, owner: boolean, now = new Date()): TaskNotice[] {
  const notices: TaskNotice[] = [];
  for (const task of tasks) {
    if (!taskNeedsMaster(task) || !task.assigneePhone) continue;
    if (!owner && canonPhone(task.assigneePhone) !== canonPhone(phone)) continue;
    const assignment = `${task.id}:${canonPhone(task.assigneePhone)}`;
    notices.push({ id: `assigned:${assignment}:${task.createdAt}`, taskId: task.id, kind: "assigned", at: task.createdAt });
    if (task.nextAt && nextActionState(task, now) === "overdue") {
      notices.push({ id: `overdue:${assignment}:${task.nextAt}:${task.nextAction}`, taskId: task.id, kind: "overdue", at: task.nextAt });
    }
  }
  return notices.sort((a, b) => (a.kind === b.kind ? Date.parse(b.at) - Date.parse(a.at) : a.kind === "overdue" ? -1 : 1));
}