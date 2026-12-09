import { describe, expect, it } from 'vitest';
import type { TodoItem } from '../types/tasks';
import {
  filterAndSortTasks,
  formatDueDateLabel,
  getTaskStats,
  isTaskOverdue,
} from './tasks';

function makeTask(partial: Partial<TodoItem>): TodoItem {
  return {
    id: '1',
    userId: null,
    title: 'Задача',
    completed: false,
    priority: 'medium',
    dueDate: null,
    details: '',
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T10:00:00.000Z',
    completedAt: null,
    deletedAt: null,
    syncPending: true,
    ...partial,
  };
}

describe('tasks utils', () => {
  it('filters by status and search query, and sorts active + high priority first', () => {
    const tasks: TodoItem[] = [
      makeTask({ id: '1', title: 'Низкий', priority: 'low' }),
      makeTask({ id: '2', title: 'Выполнено', completed: true, priority: 'high' }),
      makeTask({ id: '3', title: 'Срочно купить', priority: 'high', dueDate: '2026-12-10' }),
      makeTask({ id: '4', title: 'Обычная', priority: 'medium', details: 'купить позже' }),
    ];

    const all = filterAndSortTasks(tasks, 'all', '');
    expect(all.map((t) => t.id)).toEqual(['3', '4', '1', '2']);

    const activeOnly = filterAndSortTasks(tasks, 'active', '');
    expect(activeOnly.map((t) => t.id)).toEqual(['3', '4', '1']);

    const search = filterAndSortTasks(tasks, 'all', 'купить');
    expect(search.map((t) => t.id)).toEqual(['3', '4']);
  });

  it('computes task stats and due date labels', () => {
    const tasks: TodoItem[] = [
      makeTask({ id: '1', completed: true }),
      makeTask({ id: '2', completed: false, dueDate: '2026-12-08' }),
      makeTask({ id: '3', completed: false, dueDate: '2026-12-09' }),
    ];

    expect(getTaskStats(tasks)).toEqual({
      total: 3,
      completed: 1,
      active: 2,
      progressPct: 33,
    });

    expect(isTaskOverdue(tasks[1], '2026-12-09')).toBe(true);
    expect(isTaskOverdue(tasks[2], '2026-12-09')).toBe(false);
    expect(formatDueDateLabel('2026-12-09', '2026-12-09')).toBe('Сегодня');
    expect(formatDueDateLabel('2026-12-10', '2026-12-09')).toBe('Завтра');
    expect(formatDueDateLabel('2026-12-08', '2026-12-09')).toBe('Вчера');
  });
});
