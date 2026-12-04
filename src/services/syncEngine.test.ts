import { describe, expect, it } from 'vitest';
import { mergeByUpdatedAt } from './syncEngine';

describe('mergeByUpdatedAt', () => {
  it('adds new remote records', () => {
    const local = [{ id: '1', updatedAt: '2026-01-01T10:00:00Z', syncPending: false, title: 'A' }];
    const remote = [{ id: '2', updatedAt: '2026-01-01T11:00:00Z', syncPending: false, title: 'B' }];

    const res = mergeByUpdatedAt(local, remote);
    expect(res.merged).toHaveLength(2);
    expect(res.changed.map((x) => x.id)).toEqual(['2']);
  });

  it('keeps local pending edit when local is newer than remote', () => {
    const local = [{ id: '1', updatedAt: '2026-01-01T12:00:00Z', syncPending: true, title: 'Local' }];
    const remote = [{ id: '1', updatedAt: '2026-01-01T11:00:00Z', syncPending: false, title: 'Remote' }];

    const res = mergeByUpdatedAt(local, remote);
    expect(res.merged[0].title).toBe('Local');
    expect(res.changed).toHaveLength(0);
  });

  it('accepts remote update when remote is newer than local pending edit', () => {
    const local = [{ id: '1', updatedAt: '2026-01-01T10:00:00Z', syncPending: true, title: 'Old' }];
    const remote = [{ id: '1', updatedAt: '2026-01-01T12:00:00Z', syncPending: false, title: 'New' }];

    const res = mergeByUpdatedAt(local, remote);
    expect(res.merged[0].title).toBe('New');
    expect(res.changed).toHaveLength(1);
  });
});
