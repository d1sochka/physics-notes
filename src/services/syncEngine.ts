import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  getAllFolders,
  getAllNotes,
  getAllTasks,
  getMeta,
  saveFoldersBulk,
  saveNotesBulk,
  saveTasksBulk,
  setMeta,
} from '../storage/localDb';
import type { Folder, Note } from '../types/notes';
import type { TaskPriority, TodoItem } from '../types/tasks';

interface RemoteFolderRow {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface RemoteNoteRow {
  id: string;
  user_id: string;
  folder_id: string | null;
  title: string;
  content: string;
  tags: string[] | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface RemoteTaskRow {
  id: string;
  user_id: string;
  title: string;
  completed: boolean;
  priority: string | null;
  due_date: string | null;
  details: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  deleted_at: string | null;
}

export function toRemoteFolder(folder: Folder, userId: string): RemoteFolderRow {
  return {
    id: folder.id,
    user_id: userId,
    name: folder.name,
    created_at: folder.createdAt,
    updated_at: folder.updatedAt,
    deleted_at: folder.deletedAt,
  };
}

export function fromRemoteFolder(row: RemoteFolderRow): Folder {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncPending: false,
  };
}

export function toRemoteNote(note: Note, userId: string): RemoteNoteRow {
  return {
    id: note.id,
    user_id: userId,
    folder_id: note.folderId,
    title: note.title,
    content: note.content,
    tags: note.tags,
    pinned: note.pinned,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
    deleted_at: note.deletedAt,
  };
}

export function fromRemoteNote(row: RemoteNoteRow): Note {
  return {
    id: row.id,
    userId: row.user_id,
    folderId: row.folder_id,
    title: row.title,
    content: row.content,
    tags: Array.isArray(row.tags) ? row.tags : [],
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncPending: false,
  };
}

function normalizePriority(value: string | null | undefined): TaskPriority {
  if (value === 'high' || value === 'low' || value === 'medium') return value;
  return 'medium';
}

export function toRemoteTask(task: TodoItem, userId: string): RemoteTaskRow {
  return {
    id: task.id,
    user_id: userId,
    title: task.title,
    completed: task.completed,
    priority: task.priority,
    due_date: task.dueDate,
    details: task.details,
    created_at: task.createdAt,
    updated_at: task.updatedAt,
    completed_at: task.completedAt,
    deleted_at: task.deletedAt,
  };
}

export function fromRemoteTask(row: RemoteTaskRow): TodoItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    completed: Boolean(row.completed),
    priority: normalizePriority(row.priority),
    dueDate: row.due_date ?? null,
    details: row.details ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at ?? null,
    deletedAt: row.deleted_at ?? null,
    syncPending: false,
  };
}

function isMissingTasksTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: string }).code ?? '');
  const message = String((err as { message?: string }).message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    (message.includes('tasks') && (message.includes('schema cache') || message.includes('does not exist')))
  );
}

/**
 * Merges incoming remote items into local state using Last-Write-Wins by updatedAt.
 */
export function mergeByUpdatedAt<T extends { id: string; updatedAt: string; syncPending: boolean }>(
  localItems: T[],
  remoteItems: T[],
): { merged: T[]; changed: T[] } {
  const localMap = new Map(localItems.map((item) => [item.id, item]));
  const changed: T[] = [];

  for (const remote of remoteItems) {
    const local = localMap.get(remote.id);
    if (!local) {
      localMap.set(remote.id, remote);
      changed.push(remote);
      continue;
    }

    const remoteTime = new Date(remote.updatedAt).getTime();
    const localTime = new Date(local.updatedAt).getTime();

    if (remoteTime > localTime) {
      localMap.set(remote.id, remote);
      changed.push(remote);
    }
  }

  return { merged: Array.from(localMap.values()), changed };
}

function getLastSyncMetaKey(userId: string): string {
  return `last_sync_at_${userId}`;
}

/**
 * Performs a full bidirectional delta sync (push pending local -> pull remote updates).
 */
export async function runSync(
  client: SupabaseClient,
  userId: string,
): Promise<{ folders: Folder[]; notes: Note[]; tasks: TodoItem[] }> {
  const localFolders = await getAllFolders();
  const localNotes = await getAllNotes();
  const localTasks = await getAllTasks();

  // 1. Push pending folders first (notes reference folder_id)
  const pendingFolders = localFolders.filter((f) => f.syncPending);
  if (pendingFolders.length > 0) {
    const payload = pendingFolders.map((f) => toRemoteFolder(f, userId));
    const { error } = await client.from('folders').upsert(payload, { onConflict: 'id' });
    if (error) throw error;

    await saveFoldersBulk(
      pendingFolders.map((f) => ({ ...f, userId, syncPending: false })),
    );
  }

  // 2. Push pending notes
  const pendingNotes = localNotes.filter((n) => n.syncPending);
  if (pendingNotes.length > 0) {
    const payload = pendingNotes.map((n) => toRemoteNote(n, userId));
    const { error } = await client.from('notes').upsert(payload, { onConflict: 'id' });
    if (error) throw error;

    await saveNotesBulk(
      pendingNotes.map((n) => ({ ...n, userId, syncPending: false })),
    );
  }

  // 2.5 Push pending tasks (skip gracefully if public.tasks is not yet created in Supabase)
  let tasksTableAvailable = true;
  const pendingTasks = localTasks.filter((t) => t.syncPending);
  if (pendingTasks.length > 0) {
    const payload = pendingTasks.map((t) => toRemoteTask(t, userId));
    const { error } = await client.from('tasks').upsert(payload, { onConflict: 'id' });
    if (error) {
      if (isMissingTasksTableError(error)) {
        tasksTableAvailable = false;
      } else {
        throw error;
      }
    } else {
      await saveTasksBulk(
        pendingTasks.map((t) => ({ ...t, userId, syncPending: false })),
      );
    }
  }

  // 3. Pull remote changes since last sync
  const lastSyncKey = getLastSyncMetaKey(userId);
  const lastSyncAt = await getMeta(lastSyncKey);

  let foldersQuery = client.from('folders').select('*').eq('user_id', userId);
  let notesQuery = client.from('notes').select('*').eq('user_id', userId);

  if (lastSyncAt) {
    foldersQuery = foldersQuery.gte('updated_at', lastSyncAt);
    notesQuery = notesQuery.gte('updated_at', lastSyncAt);
  }

  const [{ data: remoteFolderRows, error: fErr }, { data: remoteNoteRows, error: nErr }] =
    await Promise.all([foldersQuery, notesQuery]);

  if (fErr) throw fErr;
  if (nErr) throw nErr;

  const refreshedFolders = await getAllFolders();
  const refreshedNotes = await getAllNotes();

  const remoteFolders = ((remoteFolderRows ?? []) as RemoteFolderRow[]).map(fromRemoteFolder);
  const remoteNotes = ((remoteNoteRows ?? []) as RemoteNoteRow[]).map(fromRemoteNote);

  const folderMerge = mergeByUpdatedAt(refreshedFolders, remoteFolders);
  const noteMerge = mergeByUpdatedAt(refreshedNotes, remoteNotes);

  if (folderMerge.changed.length > 0) {
    await saveFoldersBulk(folderMerge.changed);
  }
  if (noteMerge.changed.length > 0) {
    await saveNotesBulk(noteMerge.changed);
  }

  let mergedTasks = await getAllTasks();
  if (tasksTableAvailable) {
    let tasksQuery = client.from('tasks').select('*').eq('user_id', userId);
    if (lastSyncAt) {
      tasksQuery = tasksQuery.gte('updated_at', lastSyncAt);
    }
    const { data: remoteTaskRows, error: tErr } = await tasksQuery;
    if (tErr) {
      if (!isMissingTasksTableError(tErr)) throw tErr;
    } else {
      const refreshedTasks = await getAllTasks();
      const remoteTasks = ((remoteTaskRows ?? []) as RemoteTaskRow[]).map(fromRemoteTask);
      const taskMerge = mergeByUpdatedAt(refreshedTasks, remoteTasks);
      if (taskMerge.changed.length > 0) {
        await saveTasksBulk(taskMerge.changed);
      }
      mergedTasks = taskMerge.merged;
    }
  }

  await setMeta(lastSyncKey, new Date().toISOString());

  return {
    folders: folderMerge.merged,
    notes: noteMerge.merged,
    tasks: mergedTasks,
  };
}

/**
 * Subscribes to Supabase Realtime changes for folders and notes of the current user.
 */
export function subscribeToRealtimeSync(
  client: SupabaseClient,
  userId: string,
  onRemoteUpdate: () => void,
): () => void {
  const channel: RealtimeChannel = client
    .channel(`physics-sync-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'folders',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        const row = payload.new as RemoteFolderRow | undefined;
        if (!row?.id) return;
        const local = await getAllFolders();
        const { changed } = mergeByUpdatedAt(local, [fromRemoteFolder(row)]);
        if (changed.length > 0) {
          await saveFoldersBulk(changed);
          onRemoteUpdate();
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notes',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        const row = payload.new as RemoteNoteRow | undefined;
        if (!row?.id) return;
        const local = await getAllNotes();
        const { changed } = mergeByUpdatedAt(local, [fromRemoteNote(row)]);
        if (changed.length > 0) {
          await saveNotesBulk(changed);
          onRemoteUpdate();
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        const row = payload.new as RemoteTaskRow | undefined;
        if (!row?.id) return;
        const local = await getAllTasks();
        const { changed } = mergeByUpdatedAt(local, [fromRemoteTask(row)]);
        if (changed.length > 0) {
          await saveTasksBulk(changed);
          onRemoteUpdate();
        }
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
