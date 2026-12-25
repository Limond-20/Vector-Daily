import type { SQLiteDatabase } from 'expo-sqlite';
import { applySyncedBundle, getUserState } from '../db/client';
import { GitHubSyncService, type SyncResult, type SyncStorageAdapter } from './GitHubSyncService';

export function createSqliteSyncAdapter(db: SQLiteDatabase): SyncStorageAdapter {
  return {
    async getContentVersion(): Promise<string> {
      const user = await getUserState(db);
      return user.contentVersion;
    },
    async applyContentUpdate(bundle): Promise<void> {
      await applySyncedBundle(db, bundle);
    },
  };
}

export async function syncContentFromGitHub(
  db: SQLiteDatabase,
  options: { force?: boolean } = {}
): Promise<SyncResult> {
  const adapter = createSqliteSyncAdapter(db);
  const service = new GitHubSyncService(adapter);
  return service.sync(options);
}
