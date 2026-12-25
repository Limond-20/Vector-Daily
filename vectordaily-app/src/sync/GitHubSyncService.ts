import {
  ManifestSchema,
  validateContentBundle,
  type ValidatedContentBundle,
} from '../types/content';

export const DEFAULT_CONTENT_BASE_URL =
  'https://raw.githubusercontent.com/Limond-20/Vector-Daily/main/vectordaily-content';

export interface SyncStorageAdapter {
  getContentVersion(): Promise<string>;
  applyContentUpdate(bundle: ValidatedContentBundle): Promise<void>;
}

export type SyncResult =
  | { status: 'up_to_date'; version: string }
  | {
      status: 'updated';
      previousVersion: string;
      version: string;
      exercisesSynced: number;
      notesSynced: number;
    }
  | { status: 'invalid'; version: string; errors: Array<{ scope: string; message: string }> }
  | { status: 'offline'; version: string; message: string };

export interface SyncOptions {
  baseUrl?: string;
  force?: boolean;
  fetchFn?: typeof fetch;
}

function joinUrl(base: string, relativePath: string): string {
  const cleanBase = base.replace(/\/+$/, '');
  const cleanPath = relativePath.replace(/^\/+/, '');
  return `${cleanBase}/${cleanPath}`;
}

export class GitHubSyncService {
  private readonly storage: SyncStorageAdapter;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(storage: SyncStorageAdapter, options: SyncOptions = {}) {
    this.storage = storage;
    this.baseUrl = options.baseUrl ?? DEFAULT_CONTENT_BASE_URL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async sync(options: { force?: boolean } = {}): Promise<SyncResult> {
    const localVersion = await this.storage.getContentVersion();

    try {
      const manifestResp = await this.fetchFn(joinUrl(this.baseUrl, 'manifest.json'));
      if (!manifestResp.ok) {
        return {
          status: 'offline',
          version: localVersion,
          message: `No se pudo leer manifest.json (HTTP ${manifestResp.status})`,
        };
      }

      const rawManifest = await manifestResp.json();
      const manifestParsed = ManifestSchema.safeParse(rawManifest);
      if (!manifestParsed.success) {
        return {
          status: 'invalid',
          version: localVersion,
          errors: manifestParsed.error.issues.map((i) => ({
            scope: `manifest.json:${i.path.join('.')}`,
            message: i.message,
          })),
        };
      }

      const manifest = manifestParsed.data;
      if (!options.force && manifest.version === localVersion) {
        return {
          status: 'up_to_date',
          version: manifest.version,
        };
      }

      const curriculumResp = await this.fetchFn(joinUrl(this.baseUrl, manifest.curriculumPath));
      if (!curriculumResp.ok) {
        return {
          status: 'offline',
          version: localVersion,
          message: `No se pudo leer ${manifest.curriculumPath} (HTTP ${curriculumResp.status})`,
        };
      }
      const rawCurriculum = await curriculumResp.json();

      const problemsByLevel: Record<number, unknown> = {};
      const examsByLevel: Record<number, unknown> = {};
      const notesByLevel: Record<number, string> = {};

      for (const entry of manifest.levels) {
        if (entry.problemsPath) {
          const resp = await this.fetchFn(joinUrl(this.baseUrl, entry.problemsPath));
          if (!resp.ok) {
            return {
              status: 'offline',
              version: localVersion,
              message: `Error al descargar ${entry.problemsPath} (HTTP ${resp.status})`,
            };
          }
          problemsByLevel[entry.level] = await resp.json();
        }

        if (entry.examPath) {
          const resp = await this.fetchFn(joinUrl(this.baseUrl, entry.examPath));
          if (!resp.ok) {
            return {
              status: 'offline',
              version: localVersion,
              message: `Error al descargar ${entry.examPath} (HTTP ${resp.status})`,
            };
          }
          examsByLevel[entry.level] = await resp.json();
        }

        if (entry.notesPath) {
          const resp = await this.fetchFn(joinUrl(this.baseUrl, entry.notesPath));
          if (!resp.ok) {
            return {
              status: 'offline',
              version: localVersion,
              message: `Error al descargar ${entry.notesPath} (HTTP ${resp.status})`,
            };
          }
          notesByLevel[entry.level] = await resp.text();
        }
      }

      const validation = validateContentBundle({
        manifest: rawManifest,
        curriculum: rawCurriculum,
        problemsByLevel,
        examsByLevel,
        notesByLevel,
      });

      if (!validation.ok) {
        return {
          status: 'invalid',
          version: localVersion,
          errors: validation.errors,
        };
      }

      await this.storage.applyContentUpdate(validation.data);

      const exercisesSynced = Object.values(validation.data.problemsByLevel).reduce(
        (sum, list) => sum + list.length,
        0
      );
      const notesSynced = Object.keys(validation.data.notesByLevel).length;

      return {
        status: 'updated',
        previousVersion: localVersion,
        version: validation.data.manifest.version,
        exercisesSynced,
        notesSynced,
      };
    } catch (error) {
      return {
        status: 'offline',
        version: localVersion,
        message: error instanceof Error ? error.message : 'Error de red desconocido',
      };
    }
  }
}
