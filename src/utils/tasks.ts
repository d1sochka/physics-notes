import type { TaskFilter, TaskPriority, TodoItem } from '../types/tasks';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function getTodayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isTaskOverdue(task: TodoItem, todayIso = getTodayIsoDate()): boolean {
  return !task.completed && Boolean(task.dueDate) && (task.dueDate as string) < todayIso;
}

export function formatDueDateLabel(dueDate: string | null, todayIso = getTodayIsoDate()): string | null {
  if (!dueDate) return null;
  if (dueDate === todayIso) return 'Сегодня';

  const [y, m, d] = dueDate.split('-').map(Number);
  if (!y || !m || !d) return dueDate;
  const date = new Date(y, m - 1, d);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const today = new Date(ty, tm - 1, td);
  const diffDays = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 1) return 'Завтра';
  if (diffDays === -1) return 'Вчера';

  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function filterAndSortTasks(
  tasks: TodoItem[],
  filter: TaskFilter,
  query: string,
): TodoItem[] {
  const q = query.trim().toLowerCase();

  return tasks
    .filter((t) => {
      if (t.deletedAt !== null) return false;
      if (filter === 'active' && t.completed) return false;
      if (filter === 'completed' && !t.completed) return false;
      if (q) {
        const hay = `${t.title} ${t.details}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export function getTaskStats(tasks: TodoItem[]) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const active = total - completed;
  const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, active, progressPct };
}
