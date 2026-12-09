import { useCallback, useEffect, useRef, useState } from 'react';
import type { EmailOtpType, User } from '@supabase/supabase-js';
import { parseConfirmationInput } from '../utils/authConfirmation';
import {
  getAllFolders,
  getAllNotes,
  getAllTasks,
  saveFolder,
  saveNote,
  saveNotesBulk,
  saveTask,
  saveTasksBulk,
  seedInitialDataIfEmpty,
} from '../storage/localDb';
import {
  clearSupabaseConfig,
  getSupabaseClient,
  getSupabaseConfig,
  saveSupabaseConfig,
} from '../services/supabaseClient';
import { runSync, subscribeToRealtimeSync } from '../services/syncEngine';
import type { Folder, Note, SupabaseConfig, SyncStatus } from '../types/notes';
import type { TaskPriority, TodoItem } from '../types/tasks';
import { extractTags, generateId } from '../utils/notes';

export function useNotesStore() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tasks, setTasks] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [supabaseConfig, setSupabaseConfigState] = useState<SupabaseConfig | null>(() =>
    getSupabaseConfig(),
  );

  const syncTimeoutRef = useRef<number | null>(null);
  const isSyncingRef = useRef(false);
  const userRef = useRef<User | null>(null);
  const notesRef = useRef<Note[]>([]);
  const foldersRef = useRef<Folder[]>([]);
  const tasksRef = useRef<TodoItem[]>([]);

  userRef.current = user;
  notesRef.current = notes;
  foldersRef.current = folders;
  tasksRef.current = tasks;

  const reloadLocal = useCallback(async () => {
    const [allNotes, allFolders, allTasks] = await Promise.all([
      getAllNotes(),
      getAllFolders(),
      getAllTasks(),
    ]);
    setNotes(allNotes);
    setFolders(allFolders);
    setTasks(allTasks);
  }, []);

  const performSync = useCallback(async (explicitUser?: User | null) => {
    const client = getSupabaseClient();
    const activeUser = explicitUser !== undefined ? explicitUser : userRef.current;

    if (!client || !activeUser) {
      setSyncStatus('local');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const result = await runSync(client, activeUser.id);
      setNotes(result.notes);
      setFolders(result.folders);
      setTasks(result.tasks);
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка синхронизации';
      setSyncError(message);
      setSyncStatus('error');
    } finally {
      isSyncingRef.current = false;
    }
  }, []);

  const scheduleSync = useCallback(() => {
    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
    }
    syncTimeoutRef.current = window.setTimeout(() => {
      void performSync();
    }, 1000);
  }, [performSync]);

  // Initial local DB load
  useEffect(() => {
    let mounted = true;
    (async () => {
      await seedInitialDataIfEmpty();
      if (!mounted) return;
      await reloadLocal();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [reloadLocal]);

  // Auth session + Realtime sync binding (runs only when Supabase config changes)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setSyncStatus('local');
      return;
    }

    let mounted = true;
    let unsubscribeRealtime: (() => void) | null = null;
    let boundUserId: string | null = null;
    let syncedOnInitUserId: string | null = null;

    const applySessionUser = (nextUser: User | null, forceSync: boolean) => {
      if (!mounted) return;

      setUser((prev) => {
        if (prev?.id === nextUser?.id && prev?.email === nextUser?.email) {
          return prev;
        }
        return nextUser;
      });

      const nextUserId = nextUser?.id ?? null;
      if (nextUserId !== boundUserId) {
        if (unsubscribeRealtime) {
          unsubscribeRealtime();
          unsubscribeRealtime = null;
        }
        boundUserId = nextUserId;
        if (nextUser) {
          unsubscribeRealtime = subscribeToRealtimeSync(client, nextUser.id, () => {
            void reloadLocal();
            setLastSyncedAt(new Date().toISOString());
          });
        }
      }

      if (nextUser) {
        if (forceSync || syncedOnInitUserId !== nextUser.id) {
          syncedOnInitUserId = nextUser.id;
          void performSync(nextUser);
        }
      } else {
        syncedOnInitUserId = null;
        setSyncStatus('local');
      }
    };

    void client.auth.getSession().then(({ data }) => {
      applySessionUser(data.session?.user ?? null, false);
    });

    const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      const shouldSync = event === 'SIGNED_IN' || event === 'USER_UPDATED';
      applySessionUser(nextUser, shouldSync);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
      if (unsubscribeRealtime) unsubscribeRealtime();
    };
  }, [supabaseConfig, performSync, reloadLocal]);

  // Online / offline status handling
  useEffect(() => {
    const handleOnline = () => {
      void performSync();
    };
    const handleOffline = () => {
      if (userRef.current) setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [performSync]);

  const createNote = useCallback(
    async (folderId: string | null = null): Promise<Note> => {
      const now = new Date().toISOString();
      const newNote: Note = {
        id: generateId(),
        userId: user?.id ?? null,
        folderId,
        title: '',
        content: '',
        tags: [],
        pinned: false,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        syncPending: true,
      };
      await saveNote(newNote);
      setNotes((prev) => [newNote, ...prev]);
      scheduleSync();
      return newNote;
    },
    [user, scheduleSync],
  );

  const updateNote = useCallback(
    async (
      id: string,
      patch: Partial<Pick<Note, 'title' | 'content' | 'folderId' | 'pinned'>>,
    ) => {
      const existing = notesRef.current.find((n) => n.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const nextContent = patch.content !== undefined ? patch.content : existing.content;
      const updatedNote: Note = {
        ...existing,
        ...patch,
        tags: patch.content !== undefined ? extractTags(nextContent) : existing.tags,
        updatedAt: now,
        syncPending: true,
      };

      setNotes((prev) => prev.map((note) => (note.id === id ? updatedNote : note)));
      await saveNote(updatedNote);
      scheduleSync();
    },
    [scheduleSync],
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const existing = notesRef.current.find((n) => n.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const deleted: Note = {
        ...existing,
        deletedAt: now,
        updatedAt: now,
        syncPending: true,
      };

      setNotes((prev) => prev.map((note) => (note.id === id ? deleted : note)));
      await saveNote(deleted);
      scheduleSync();
    },
    [scheduleSync],
  );

  const togglePinNote = useCallback(
    async (id: string) => {
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      await updateNote(id, { pinned: !target.pinned });
    },
    [notes, updateNote],
  );

  const createFolder = useCallback(
    async (name: string): Promise<Folder | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const now = new Date().toISOString();
      const folder: Folder = {
        id: generateId(),
        userId: user?.id ?? null,
        name: trimmed,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        syncPending: true,
      };
      await saveFolder(folder);
      setFolders((prev) => [...prev, folder]);
      scheduleSync();
      return folder;
    },
    [user, scheduleSync],
  );

  const renameFolder = useCallback(
    async (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const existing = foldersRef.current.find((f) => f.id === id);
      if (!existing) return;

      const now = new Date().toISOString();
      const updated: Folder = {
        ...existing,
        name: trimmed,
        updatedAt: now,
        syncPending: true,
      };

      setFolders((prev) => prev.map((f) => (f.id === id ? updated : f)));
      await saveFolder(updated);
      scheduleSync();
    },
    [scheduleSync],
  );

  const deleteFolder = useCallback(
    async (id: string) => {
      const existingFolder = foldersRef.current.find((f) => f.id === id);
      if (!existingFolder) return;

      const now = new Date().toISOString();
      const deletedFolder: Folder = {
        ...existingFolder,
        deletedAt: now,
        updatedAt: now,
        syncPending: true,
      };

      const affectedNotes = notesRef.current
        .filter((n) => n.folderId === id)
        .map((n) => ({ ...n, folderId: null, updatedAt: now, syncPending: true }));
      const affectedIds = new Set(affectedNotes.map((n) => n.id));
      const affectedMap = new Map(affectedNotes.map((n) => [n.id, n]));

      setFolders((prev) => prev.map((f) => (f.id === id ? deletedFolder : f)));
      setNotes((prev) => prev.map((n) => (affectedIds.has(n.id) ? affectedMap.get(n.id)! : n)));

      await saveFolder(deletedFolder);
      if (affectedNotes.length > 0) await saveNotesBulk(affectedNotes);
      scheduleSync();
    },
    [scheduleSync],
  );

  const configureSupabase = useCallback((config: SupabaseConfig) => {
    saveSupabaseConfig(config);
    setSupabaseConfigState({
      url: config.url.trim().replace(/\/+$/, ''),
      anonKey: config.anonKey.trim(),
    });
    setSyncError(null);
  }, []);

  const disconnectSupabase = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    clearSupabaseConfig();
    setSupabaseConfigState(null);
    setUser(null);
    setSyncStatus('local');
    setSyncError(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Сначала укажите URL и Anon Key вашего проекта Supabase');
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string): Promise<{ needsConfirmation: boolean }> => {
      const client = getSupabaseClient();
      if (!client) throw new Error('Сначала укажите URL и Anon Key вашего проекта Supabase');
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    [],
  );

  const verifyEmailConfirmation = useCallback(
    async (email: string, codeOrUrl: string): Promise<void> => {
      const client = getSupabaseClient();
      if (!client) throw new Error('Сначала укажите URL и Anon Key вашего проекта Supabase');

      const parsed = parseConfirmationInput(codeOrUrl);
      if (parsed.kind === 'invalid') {
        throw new Error('Введите 6-значный код из письма или вставьте ссылку подтверждения.');
      }

      if (parsed.kind === 'sessionTokens') {
        const { error } = await client.auth.setSession({
          access_token: parsed.accessToken,
          refresh_token: parsed.refreshToken,
        });
        if (error) throw error;
        return;
      }

      if (parsed.kind === 'tokenHash') {
        const { error } = await client.auth.verifyOtp({
          token_hash: parsed.tokenHash,
          type: parsed.type,
        });
        if (error) throw error;
        return;
      }

      if (parsed.kind === 'verifyUrl') {
        const urlObj = new URL(parsed.url);
        const token = urlObj.searchParams.get('token');
        const type = (urlObj.searchParams.get('type') ?? 'signup') as EmailOtpType;
        if (!token) throw new Error('В ссылке не найден токен подтверждения.');

        const { error } = await client.auth.verifyOtp({
          token_hash: token,
          type,
        });
        if (error) throw error;
        return;
      }

      // OTP 6-8 digit code
      const { error } = await client.auth.verifyOtp({
        email: email.trim(),
        token: parsed.token,
        type: 'signup',
      });
      if (error) {
        // Fallback to 'email' OTP type in case email OTP login was used
        const fallback = await client.auth.verifyOtp({
          email: email.trim(),
          token: parsed.token,
          type: 'email',
        });
        if (fallback.error) throw error;
      }
    },
    [],
  );

  const resendConfirmation = useCallback(async (email: string): Promise<void> => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Сначала укажите URL и Anon Key вашего проекта Supabase');
    const { error } = await client.auth.resend({
      type: 'signup',
      email: email.trim(),
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
    setUser(null);
    setSyncStatus('local');
  }, []);

  const triggerSync = useCallback(async () => {
    if (syncTimeoutRef.current !== null) {
      window.clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    await performSync();
  }, [performSync]);

  const addTask = useCallback(
    async (
      title: string,
      options?: { priority?: TaskPriority; dueDate?: string | null; details?: string },
    ) => {
      const trimmed = title.trim();
      if (!trimmed) return null;
      const now = new Date().toISOString();
      const item: TodoItem = {
        id: generateId(),
        userId: userRef.current?.id ?? null,
        title: trimmed,
        completed: false,
        priority: options?.priority ?? 'medium',
        dueDate: options?.dueDate?.trim() ? options.dueDate.trim() : null,
        details: options?.details?.trim() ?? '',
        createdAt: now,
        updatedAt: now,
        completedAt: null,
        deletedAt: null,
        syncPending: true,
      };
      setTasks((prev) => [item, ...prev]);
      await saveTask(item);
      scheduleSync();
      return item;
    },
    [scheduleSync],
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const existing = tasksRef.current.find((t) => t.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const nextCompleted = !existing.completed;
      const updated: TodoItem = {
        ...existing,
        completed: nextCompleted,
        completedAt: nextCompleted ? now : null,
        updatedAt: now,
        syncPending: true,
      };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      await saveTask(updated);
      scheduleSync();
    },
    [scheduleSync],
  );

  const updateTask = useCallback(
    async (
      id: string,
      patch: Partial<Pick<TodoItem, 'title' | 'priority' | 'dueDate' | 'details'>>,
    ) => {
      const existing = tasksRef.current.find((t) => t.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const updated: TodoItem = {
        ...existing,
        ...patch,
        title: patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
        updatedAt: now,
        syncPending: true,
      };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      await saveTask(updated);
      scheduleSync();
    },
    [scheduleSync],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const existing = tasksRef.current.find((t) => t.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const deleted: TodoItem = {
        ...existing,
        deletedAt: now,
        updatedAt: now,
        syncPending: true,
      };
      setTasks((prev) => prev.map((t) => (t.id === id ? deleted : t)));
      await saveTask(deleted);
      scheduleSync();
    },
    [scheduleSync],
  );

  const clearCompleted = useCallback(async () => {
    const now = new Date().toISOString();
    const toDelete = tasksRef.current.filter((t) => t.completed && t.deletedAt === null);
    if (toDelete.length === 0) return;
    const deletedMap = new Map<string, TodoItem>(
      toDelete.map((t) => [
        t.id,
        { ...t, deletedAt: now, updatedAt: now, syncPending: true },
      ]),
    );
    setTasks((prev) => prev.map((t) => deletedMap.get(t.id) ?? t));
    await saveTasksBulk(Array.from(deletedMap.values()));
    scheduleSync();
  }, [scheduleSync]);

  return {
    notes,
    folders,
    tasks,
    loading,
    user,
    syncStatus,
    syncError,
    lastSyncedAt,
    supabaseConfig,
    createNote,
    updateNote,
    deleteNote,
    togglePinNote,
    createFolder,
    renameFolder,
    deleteFolder,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
    clearCompleted,
    triggerSync,
    configureSupabase,
    disconnectSupabase,
    signIn,
    signUp,
    verifyEmailConfirmation,
    resendConfirmation,
    signOut,
  };
}
