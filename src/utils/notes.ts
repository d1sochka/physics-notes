import type { FilterScope, Note } from '../types/notes';

const TAG_REGEX = /(?:^|[\s(])#([a-zA-Zа-яА-ЯёЁ][a-zA-Zа-яА-ЯёЁ0-9_-]{0,31})/g;

/**
 * Generates a RFC4122-compliant UUID v4 string.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Extracts unique lowercase hashtags from note text (ignores Markdown headings).
 */
export function extractTags(content: string): string[] {
  const tags = new Set<string>();
  const lines = content.split(/\r?\n/);

  for (const line of lines) {
    // Skip fenced code block markers or markdown headings like "# Heading"
    if (/^\s*#{1,6}\s+/.test(line)) {
      continue;
    }
    let match: RegExpExecArray | null;
    TAG_REGEX.lastIndex = 0;
    while ((match = TAG_REGEX.exec(line)) !== null) {
      tags.add(match[1].toLowerCase());
    }
  }

  return Array.from(tags).sort((a, b) => a.localeCompare(b, 'ru'));
}

/**
 * Resolves a human-readable title for a note.
 */
export function deriveNoteTitle(title: string, content: string): string {
  const trimmedTitle = title.trim();
  if (trimmedTitle) return trimmedTitle;

  const firstLine = content
    .split(/\r?\n/)
    .map((line) => line.replace(/^#{1,6}\s+/, '').trim())
    .find((line) => line.length > 0);

  return firstLine ? firstLine.slice(0, 80) : 'Без названия';
}

/**
 * Builds a clean single-line snippet from Markdown content.
 */
export function getNoteExcerpt(content: string): string {
  const cleaned = content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned.slice(0, 120) || 'Пустая заметка';
}

/**
 * Formats an ISO timestamp concisely in Russian.
 */
export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return 'только что';
  if (diffMin < 60) return `${diffMin} мин`;

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  const isSameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    ...(isSameYear ? {} : { year: 'numeric' }),
  });
}

const FOLDER_TONES = ['amber', 'teal', 'indigo', 'rose'] as const;

export type FolderTone = (typeof FOLDER_TONES)[number];

/**
 * Returns a consistent subtle badge tone for a folder name.
 */
export function getFolderTone(name: string): FolderTone {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return FOLDER_TONES[Math.abs(hash) % FOLDER_TONES.length];
}

/**
 * Filters active notes by scope and search query, sorting pinned first then newest updated.
 */
export function filterAndSortNotes(
  notes: Note[],
  scope: FilterScope,
  searchQuery: string,
): Note[] {
  const query = searchQuery.trim().toLowerCase();

  return notes
    .filter((note) => note.deletedAt === null)
    .filter((note) => {
      switch (scope.type) {
        case 'all':
          return true;
        case 'pinned':
          return note.pinned;
        case 'folder':
          return note.folderId === scope.folderId;
        case 'tag':
          return note.tags.includes(scope.tag.toLowerCase());
      }
    })
    .filter((note) => {
      if (!query) return true;
      const inTitle = note.title.toLowerCase().includes(query);
      const inContent = note.content.toLowerCase().includes(query);
      const inTags = note.tags.some((t) => t.includes(query.replace(/^#/, '')));
      return inTitle || inContent || inTags;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
}
