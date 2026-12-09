export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskFilter = 'all' | 'active' | 'completed';

export interface TodoItem {
  id: string;
  userId: string | null;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  dueDate: string | null;
  details: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
  syncPending: boolean;
}
