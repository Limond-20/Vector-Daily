import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getDatabase } from './client';
import { syncContentFromGitHub } from '../sync/sqliteSyncAdapter';
import type { SyncResult } from '../sync/GitHubSyncService';

interface DatabaseContextValue {
  db: SQLiteDatabase | null;
  ready: boolean;
  error: string | null;
  dataVersion: number;
  lastSync: SyncResult | null;
  refresh: () => void;
  runSync: (force?: boolean) => Promise<SyncResult | null>;
}

const DatabaseContext = createContext<DatabaseContextValue>({
  db: null,
  ready: false,
  error: null,
  dataVersion: 0,
  lastSync: null,
  refresh: () => {},
  runSync: async () => null,
});

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);

  const refresh = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const runSync = useCallback(
    async (force = false): Promise<SyncResult | null> => {
      if (!db) return null;
      const result = await syncContentFromGitHub(db, { force });
      setLastSync(result);
      if (result.status === 'updated') {
        setDataVersion((v) => v + 1);
      }
      return result;
    },
    [db]
  );

  useEffect(() => {
    let active = true;
    getDatabase()
      .then((database) => {
        if (!active) return;
        setDb(database);
        setReady(true);
        // Silent background offline-first sync on launch
        syncContentFromGitHub(database)
          .then((result) => {
            if (!active) return;
            setLastSync(result);
            if (result.status === 'updated') {
              setDataVersion((v) => v + 1);
            }
          })
          .catch(() => {
            // Never block offline startup
          });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No se pudo inicializar SQLite');
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <DatabaseContext.Provider value={{ db, ready, error, dataVersion, lastSync, refresh, runSync }}>
      {children}
    </DatabaseContext.Provider>
  );
}

export function useVectorDB() {
  return useContext(DatabaseContext);
}
