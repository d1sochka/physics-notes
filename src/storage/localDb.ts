import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Folder, Note } from '../types/notes';
import type { TodoItem } from '../types/tasks';
import { extractTags, generateId } from '../utils/notes';

interface PhysicsNotesDB extends DBSchema {
  notes: {
    key: string;
    value: Note;
    indexes: { 'by-updated': string };
  };
  folders: {
    key: string;
    value: Folder;
    indexes: { 'by-updated': string };
  };
  tasks: {
    key: string;
    value: TodoItem;
    indexes: { 'by-updated': string };
  };
  meta: {
    key: string;
    value: string;
  };
}

const DB_NAME = 'physics-notes-db';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<PhysicsNotesDB>> | null = null;

function getDb(): Promise<IDBPDatabase<PhysicsNotesDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PhysicsNotesDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('notes')) {
          const notesStore = db.createObjectStore('notes', { keyPath: 'id' });
          notesStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('folders')) {
          const foldersStore = db.createObjectStore('folders', { keyPath: 'id' });
          foldersStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('tasks')) {
          const tasksStore = db.createObjectStore('tasks', { keyPath: 'id' });
          tasksStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllNotes(): Promise<Note[]> {
  const db = await getDb();
  return db.getAll('notes');
}

export async function saveNote(note: Note): Promise<void> {
  const db = await getDb();
  await db.put('notes', note);
}

export async function saveNotesBulk(notes: Note[]): Promise<void> {
  if (notes.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('notes', 'readwrite');
  await Promise.all([...notes.map((n) => tx.store.put(n)), tx.done]);
}

export async function getAllFolders(): Promise<Folder[]> {
  const db = await getDb();
  return db.getAll('folders');
}

export async function saveFolder(folder: Folder): Promise<void> {
  const db = await getDb();
  await db.put('folders', folder);
}

export async function saveFoldersBulk(folders: Folder[]): Promise<void> {
  if (folders.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('folders', 'readwrite');
  await Promise.all([...folders.map((f) => tx.store.put(f)), tx.done]);
}

export async function getAllTasks(): Promise<TodoItem[]> {
  const db = await getDb();
  const existing = await db.getAll('tasks');
  if (existing.length === 0 && typeof localStorage !== 'undefined') {
    try {
      const legacyRaw = localStorage.getItem('physics_notes_tasks');
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<TodoItem>[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const migrated: TodoItem[] = parsed.map((t) => ({
            id: t.id || generateId(),
            userId: t.userId ?? null,
            title: t.title || 'Задача',
            completed: Boolean(t.completed),
            priority: t.priority ?? 'medium',
            dueDate: t.dueDate ?? null,
            details: t.details ?? '',
            createdAt: t.createdAt || new Date().toISOString(),
            updatedAt: t.updatedAt || new Date().toISOString(),
            completedAt: t.completedAt ?? null,
            deletedAt: t.deletedAt ?? null,
            syncPending: true,
          }));
          await saveTasksBulk(migrated);
          localStorage.removeItem('physics_notes_tasks');
          return migrated;
        }
      }
    } catch {
      // Ignore malformed legacy localStorage
    }
  }
  return existing;
}

export async function saveTask(task: TodoItem): Promise<void> {
  const db = await getDb();
  await db.put('tasks', task);
}

export async function saveTasksBulk(tasks: TodoItem[]): Promise<void> {
  if (tasks.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('tasks', 'readwrite');
  await Promise.all([...tasks.map((t) => tx.store.put(t)), tx.done]);
}

export async function getMeta(key: string): Promise<string | undefined> {
  const db = await getDb();
  return db.get('meta', key);
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.put('meta', value, key);
}

export async function deleteMeta(key: string): Promise<void> {
  const db = await getDb();
  await db.delete('meta', key);
}

/**
 * Seeds initial starter folder and welcome note on first app launch.
 */
export async function seedInitialDataIfEmpty(): Promise<void> {
  const initialized = await getMeta('initialized');
  if (initialized === 'true') return;

  const existingNotes = await getAllNotes();
  const existingFolders = await getAllFolders();
  if (existingNotes.length > 0 || existingFolders.length > 0) {
    await setMeta('initialized', 'true');
    return;
  }

  const now = new Date().toISOString();
  const folderId = generateId();

  const starterFolder: Folder = {
    id: folderId,
    userId: null,
    name: 'Идеи',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncPending: true,
  };

  const welcomeContent = `Добро пожаловать в **Physics Notes** — минималистичные заметки с синхронизацией между ПК и Android.

### Возможности
- **Markdown** с режимами редактирования, предпросмотра и раздельного экрана
- **Теги** прямо в тексте — например, #добро_пожаловать или #идеи
- **Папки** и **мгновенный поиск** (\`Ctrl+K\`)
- **Оффлайн-режим**: всё сохраняется локально и автоматически синхронизируется с облаком

> Откройте **Настройки → Синхронизация**, чтобы подключить ваш проект Supabase и связать устройства.`;

  const welcomeNote: Note = {
    id: generateId(),
    userId: null,
    folderId,
    title: 'Начало работы',
    content: welcomeContent,
    tags: extractTags(welcomeContent),
    pinned: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncPending: true,
  };

  await saveFolder(starterFolder);
  await saveNote(welcomeNote);
  await setMeta('initialized', 'true');
}
