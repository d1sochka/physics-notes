export type ThemeMode = 'light' | 'dark' | 'system';

export type EditorMode = 'edit' | 'preview' | 'split';

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface Folder {
  id: string;
  userId: string | null;
  name: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncPending: boolean;
}

export interface Note {
  id: string;
  userId: string | null;
  folderId: string | null;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  syncPending: boolean;
}

export type FilterScope =
  | { type: 'all' }
  | { type: 'pinned' }
  | { type: 'folder'; folderId: string }
  | { type: 'tag'; tag: string };
