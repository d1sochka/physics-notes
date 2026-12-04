import { describe, expect, it } from 'vitest';
import type { Note } from '../types/notes';
import {
  deriveNoteTitle,
  extractTags,
  filterAndSortNotes,
  getNoteExcerpt,
} from './notes';

function makeNote(overrides: Partial<Note>): Note {
  return {
    id: '1',
    userId: null,
    folderId: null,
    title: '',
    content: '',
    tags: [],
    pinned: false,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    deletedAt: null,
    syncPending: false,
    ...overrides,
  };
}

describe('extractTags', () => {
  it('extracts Cyrillic and Latin tags while ignoring Markdown headings', () => {
    const text = `# Заголовок
## Подзаголовок
Идея для #проекта и #Work_2026 (#срочно).`;
    expect(extractTags(text)).toEqual(['проекта', 'срочно', 'work_2026']);
  });

  it('deduplicates tags case-insensitively', () => {
    expect(extractTags('#Идеи и #идеи')).toEqual(['идеи']);
  });
});

describe('deriveNoteTitle & getNoteExcerpt', () => {
  it('prefers explicit title, otherwise falls back to first Markdown line', () => {
    expect(deriveNoteTitle('  План  ', 'Контент')).toBe('План');
    expect(deriveNoteTitle('', '## Вторая строка\nТекст')).toBe('Вторая строка');
    expect(deriveNoteTitle('', '')).toBe('Без названия');
  });

  it('strips markdown formatting in excerpt', () => {
    expect(getNoteExcerpt('### Заголовок\n**Жирный** [ссылка](https://example.com)')).toBe(
      'Заголовок Жирный ссылка',
    );
  });
});

describe('filterAndSortNotes', () => {
  const notes: Note[] = [
    makeNote({
      id: 'a',
      title: 'Старая заметка',
      content: 'текст про покупки',
      tags: ['дом'],
      updatedAt: '2026-01-01T10:00:00.000Z',
    }),
    makeNote({
      id: 'b',
      title: 'Закреплённая',
      content: 'важно',
      pinned: true,
      folderId: 'f1',
      updatedAt: '2026-01-01T08:00:00.000Z',
    }),
    makeNote({
      id: 'c',
      title: 'Удалённая',
      deletedAt: '2026-01-02T00:00:00.000Z',
    }),
  ];

  it('excludes deleted notes and sorts pinned first', () => {
    const res = filterAndSortNotes(notes, { type: 'all' }, '');
    expect(res.map((n) => n.id)).toEqual(['b', 'a']);
  });

  it('filters by folder, tag, and search query', () => {
    expect(filterAndSortNotes(notes, { type: 'folder', folderId: 'f1' }, '').map((n) => n.id)).toEqual([
      'b',
    ]);
    expect(filterAndSortNotes(notes, { type: 'tag', tag: 'дом' }, '').map((n) => n.id)).toEqual([
      'a',
    ]);
    expect(filterAndSortNotes(notes, { type: 'all' }, '#дом').map((n) => n.id)).toEqual(['a']);
  });
});
