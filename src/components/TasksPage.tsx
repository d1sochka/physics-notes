import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Flag,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { TaskFilter, TaskPriority, TodoItem } from '../types/tasks';
import {
  filterAndSortTasks,
  formatDueDateLabel,
  getTaskStats,
  getTodayIsoDate,
  isTaskOverdue,
} from '../utils/tasks';

interface TasksPageProps {
  tasks: TodoItem[];
  onAddTask: (
    title: string,
    options?: { priority?: TaskPriority; dueDate?: string | null; details?: string },
  ) => void;
  onToggleTask: (id: string) => void;
  onUpdateTask: (
    id: string,
    patch: Partial<Pick<TodoItem, 'title' | 'priority' | 'dueDate' | 'details'>>,
  ) => void;
  onDeleteTask: (id: string) => void;
  onClearCompleted: () => void;
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'Высокий',
  medium: 'Средний',
  low: 'Низкий',
};

export function TasksPage({
  tasks,
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onClearCompleted,
}: TasksPageProps) {
  const [titleInput, setTitleInput] = useState('');
  const [detailsInput, setDetailsInput] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [showExtra, setShowExtra] = useState(false);

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDetails, setEditDetails] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');
  const [editDueDate, setEditDueDate] = useState('');

  const todayIso = getTodayIsoDate();
  const stats = useMemo(() => getTaskStats(tasks), [tasks]);
  const visibleTasks = useMemo(
    () => filterAndSortTasks(tasks, filter, searchQuery),
    [tasks, filter, searchQuery],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleInput.trim()) return;
    onAddTask(titleInput, {
      priority,
      dueDate: dueDate || null,
      details: detailsInput,
    });
    setTitleInput('');
    setDetailsInput('');
    setDueDate('');
    setPriority('medium');
    setShowExtra(false);
  };

  const startEdit = (task: TodoItem) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDetails(task.details);
    setEditPriority(task.priority);
    setEditDueDate(task.dueDate || '');
  };

  const saveEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    onUpdateTask(id, {
      title: editTitle,
      details: editDetails.trim(),
      priority: editPriority,
      dueDate: editDueDate || null,
    });
    setEditingId(null);
  };

  return (
    <section className="page-pane">
      <div className="page-scroll">
        {/* Add Task Card */}
        <form className="task-add-card" onSubmit={handleSubmit}>
          <div className="task-add-header">
            <h2 className="device-card-heading" style={{ margin: 0 }}>
              Задачи и список дел
            </h2>
            <button
              type="button"
              className="task-extra-toggle"
              onClick={() => setShowExtra((prev) => !prev)}
            >
              {showExtra ? 'Скрыть детали' : 'Детали и срок'}
            </button>
          </div>

          <div className="task-input-row">
            <input
              type="text"
              className="task-main-input"
              placeholder="Что нужно сделать?"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
            />
            <button
              type="submit"
              className="task-add-btn"
              disabled={!titleInput.trim()}
              aria-label="Добавить задачу"
            >
              <Plus size={17} />
              <span>Добавить</span>
            </button>
          </div>

          <div className="task-priority-row">
            {(['high', 'medium', 'low'] as TaskPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                className={`task-priority-chip tone-${p} ${priority === p ? 'active' : ''}`}
                onClick={() => setPriority(p)}
              >
                <Flag size={12} />
                <span>{PRIORITY_LABELS[p]}</span>
              </button>
            ))}

            <div className="task-date-wrap">
              <Calendar size={13} className="task-date-icon" />
              <input
                type="date"
                className="task-date-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                aria-label="Срок выполнения"
              />
            </div>
          </div>

          {showExtra && (
            <textarea
              className="task-details-input"
              rows={2}
              placeholder="Комментарий или подзадачи..."
              value={detailsInput}
              onChange={(e) => setDetailsInput(e.target.value)}
            />
          )}
        </form>

        {/* Progress & Filters */}
        {tasks.length > 0 && (
          <div className="task-toolbar-card">
            <div className="task-progress-row">
              <span className="task-progress-label">
                Выполнено {stats.completed} из {stats.total}
              </span>
              <span className="task-progress-pct">{stats.progressPct}%</span>
            </div>
            <div className="task-progress-track">
              <div
                className="task-progress-fill"
                style={{ width: `${stats.progressPct}%` }}
              />
            </div>

            <div className="task-filters-row">
              <div className="task-filter-tabs">
                {(
                  [
                    ['all', `Все (${stats.total})`],
                    ['active', `Активные (${stats.active})`],
                    ['completed', `Готовые (${stats.completed})`],
                  ] as [TaskFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`task-filter-btn ${filter === key ? 'active' : ''}`}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {stats.completed > 0 && (
                <button
                  type="button"
                  className="task-clear-btn"
                  onClick={onClearCompleted}
                >
                  Очистить готовые
                </button>
              )}
            </div>

            <div className="search-box">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Поиск по задачам..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Очистить поиск"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tasks List */}
        {visibleTasks.length === 0 ? (
          <div className="device-empty-card" style={{ textAlign: 'center', padding: '24px 16px' }}>
            <CheckSquare size={26} style={{ opacity: 0.45, marginBottom: 8 }} />
            <div>
              {tasks.length === 0
                ? 'Список дел пуст. Добавьте первую задачу выше!'
                : 'По выбранному фильтру задач не найдено.'}
            </div>
          </div>
        ) : (
          <div className="tasks-list">
            {visibleTasks.map((task) => {
              const isEditing = editingId === task.id;
              const overdue = isTaskOverdue(task, todayIso);
              const dueLabel = formatDueDateLabel(task.dueDate, todayIso);

              if (isEditing) {
                return (
                  <form
                    key={task.id}
                    className="task-card editing"
                    onSubmit={(e) => saveEdit(e, task.id)}
                  >
                    <input
                      type="text"
                      className="text-input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      autoFocus
                    />
                    <textarea
                      className="task-details-input"
                      rows={2}
                      placeholder="Детали..."
                      value={editDetails}
                      onChange={(e) => setEditDetails(e.target.value)}
                    />
                    <div className="task-priority-row">
                      {(['high', 'medium', 'low'] as TaskPriority[]).map((p) => (
                        <button
                          key={p}
                          type="button"
                          className={`task-priority-chip tone-${p} ${editPriority === p ? 'active' : ''}`}
                          onClick={() => setEditPriority(p)}
                        >
                          <Flag size={12} />
                          <span>{PRIORITY_LABELS[p]}</span>
                        </button>
                      ))}
                      <div className="task-date-wrap">
                        <Calendar size={13} className="task-date-icon" />
                        <input
                          type="date"
                          className="task-date-input"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => setEditingId(null)}
                      >
                        Отмена
                      </button>
                      <button type="submit" className="primary-btn">
                        Сохранить
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div
                  key={task.id}
                  className={`task-card ${task.completed ? 'completed' : ''}`}
                >
                  <button
                    type="button"
                    className={`task-check-btn ${task.completed ? 'checked' : ''}`}
                    onClick={() => onToggleTask(task.id)}
                    aria-label={task.completed ? 'Вернуть в активные' : 'Отметить выполненной'}
                  >
                    {task.completed && <Check size={14} strokeWidth={2.8} />}
                  </button>

                  <div className="task-body" onClick={() => onToggleTask(task.id)}>
                    <div className="task-title">{task.title}</div>
                    {task.details && <div className="task-details">{task.details}</div>}
                    <div className="task-meta-row">
                      <span className={`task-badge tone-${task.priority}`}>
                        {PRIORITY_LABELS[task.priority]}
                      </span>
                      {dueLabel && (
                        <span
                          className={`task-badge ${
                            overdue ? 'tone-overdue' : task.dueDate === todayIso ? 'tone-today' : 'tone-date'
                          }`}
                        >
                          <Calendar size={11} />
                          <span>{dueLabel}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="task-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => startEdit(task)}
                      aria-label="Редактировать задачу"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label="Удалить задачу"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
