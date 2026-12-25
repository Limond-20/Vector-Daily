import { describe, expect, it, vi } from 'vitest';
import { getSeedContentBundle } from '../src/assets/seed';
import {
  GitHubSyncService,
  type SyncStorageAdapter,
} from '../src/sync/GitHubSyncService';

function createMemoryStorage(initialVersion: string): SyncStorageAdapter & {
  writes: number;
  version: string;
} {
  return {
    writes: 0,
    version: initialVersion,
    async getContentVersion() {
      return this.version;
    },
    async applyContentUpdate(bundle) {
      this.writes += 1;
      this.version = bundle.manifest.version;
    },
  };
}

function mockFetchFromMap(files: Record<string, string>) {
  return vi.fn(async (url: string | URL | Request) => {
    const key = typeof url === 'string' ? url : url.toString();
    const path = key.replace(/^https:\/\/example\.test\//, '');
    const body = files[path];
    if (body === undefined) {
      return new Response('Not found', { status: 404 });
    }
    return new Response(body, {
      status: 200,
      headers: { 'content-type': path.endsWith('.json') ? 'application/json' : 'text/markdown' },
    });
  }) as unknown as typeof fetch;
}

describe('GitHubSyncService — offline-first & Zod safety', () => {
  it('returns up_to_date without downloading content when versions match', async () => {
    const seed = getSeedContentBundle();
    const storage = createMemoryStorage(seed.manifest.version);
    const fetchFn = mockFetchFromMap({
      'manifest.json': JSON.stringify(seed.manifest),
    });

    const service = new GitHubSyncService(storage, {
      baseUrl: 'https://example.test',
      fetchFn,
    });

    const result = await service.sync();
    expect(result).toEqual({ status: 'up_to_date', version: seed.manifest.version });
    expect(storage.writes).toBe(0);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('downloads, validates, and atomically applies update on newer manifest version', async () => {
    const seed = getSeedContentBundle();
    const nextManifest = { ...seed.manifest, version: '1.1.0' };
    const storage = createMemoryStorage('1.0.0');

    const fetchFn = mockFetchFromMap({
      'manifest.json': JSON.stringify(nextManifest),
      'curriculum.json': JSON.stringify(seed.curriculum),
      'problems/level_00.json': JSON.stringify(seed.problemsByLevel[0]),
      'problems/level_01.json': JSON.stringify(seed.problemsByLevel[1]),
      'exams/exam_00.json': JSON.stringify(seed.examsByLevel[0]),
      'exams/exam_01.json': JSON.stringify(seed.examsByLevel[1]),
      'notes/level_00.md': seed.notesByLevel[0],
      'notes/level_01.md': seed.notesByLevel[1],
    });

    const service = new GitHubSyncService(storage, {
      baseUrl: 'https://example.test',
      fetchFn,
    });

    const result = await service.sync();
    expect(result.status).toBe('updated');
    if (result.status !== 'updated') return;
    expect(result.version).toBe('1.1.0');
    expect(result.exercisesSynced).toBe(16);
    expect(result.notesSynced).toBe(2);
    expect(storage.writes).toBe(1);
    expect(storage.version).toBe('1.1.0');
  });

  it('rejects malformed remote JSON via Zod without mutating local storage', async () => {
    const seed = getSeedContentBundle();
    const nextManifest = { ...seed.manifest, version: '1.2.0' };
    const badProblems = [{ ...seed.problemsByLevel[0][0], type: 'order_steps' }];
    const storage = createMemoryStorage('1.0.0');

    const fetchFn = mockFetchFromMap({
      'manifest.json': JSON.stringify(nextManifest),
      'curriculum.json': JSON.stringify(seed.curriculum),
      'problems/level_00.json': JSON.stringify(badProblems),
      'problems/level_01.json': JSON.stringify(seed.problemsByLevel[1]),
      'exams/exam_00.json': JSON.stringify(seed.examsByLevel[0]),
      'exams/exam_01.json': JSON.stringify(seed.examsByLevel[1]),
      'notes/level_00.md': seed.notesByLevel[0],
      'notes/level_01.md': seed.notesByLevel[1],
    });

    const service = new GitHubSyncService(storage, {
      baseUrl: 'https://example.test',
      fetchFn,
    });

    const result = await service.sync();
    expect(result.status).toBe('invalid');
    expect(storage.writes).toBe(0);
    expect(storage.version).toBe('1.0.0');
  });

  it('falls back gracefully to offline status on network failure', async () => {
    const storage = createMemoryStorage('1.0.0');
    const fetchFn = vi.fn(async () => {
      throw new Error('Network request failed');
    }) as unknown as typeof fetch;

    const service = new GitHubSyncService(storage, {
      baseUrl: 'https://example.test',
      fetchFn,
    });

    const result = await service.sync();
    expect(result).toEqual({
      status: 'offline',
      version: '1.0.0',
      message: 'Network request failed',
    });
    expect(storage.writes).toBe(0);
  });
});
