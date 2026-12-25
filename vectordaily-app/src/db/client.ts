import * as SQLite from 'expo-sqlite';
import {
  BaseExerciseSchema,
  CurriculumSchema,
  type BaseExercise,
  type Curriculum,
  type CurriculumLevel,
  type ValidatedContentBundle,
} from '../types/content';
import {
  evaluateAscensionEligibility,
  evaluateSkipEligibility,
  subtopicKey,
  type AscensionEligibility,
  type ErrorVaultEntry,
  type LevelMasteryState,
  type LevelStatus,
  type SkipEligibility,
  type SubtopicProgressState,
} from '../progression/progressionEngine';
import { initializeAndSeedDatabase } from './seed';

const DB_NAME = 'vectordaily.db';

let dbInstancePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstancePromise) {
    dbInstancePromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await initializeAndSeedDatabase(db);
      return db;
    })();
  }
  return dbInstancePromise;
}

export interface UserStateRecord {
  currentLevel: number;
  xp: number;
  streak: number;
  bestStreak: number;
  freezes: number;
  lastDailyDate: string | null;
  dailyReminderTime: string;
  contentVersion: string;
}

export async function getUserState(db: SQLite.SQLiteDatabase): Promise<UserStateRecord> {
  const row = await db.getFirstAsync<{
    current_level: number;
    xp: number;
    streak: number;
    best_streak: number;
    freezes: number;
    last_daily_date: string | null;
    daily_reminder_time: string;
    content_version: string;
  }>('SELECT * FROM user_state WHERE id = 1');

  if (!row) {
    throw new Error('user_state no inicializado');
  }

  return {
    currentLevel: row.current_level,
    xp: row.xp,
    streak: row.streak,
    bestStreak: row.best_streak,
    freezes: row.freezes,
    lastDailyDate: row.last_daily_date,
    dailyReminderTime: row.daily_reminder_time,
    contentVersion: row.content_version,
  };
}

export async function getCachedCurriculum(db: SQLite.SQLiteDatabase): Promise<Curriculum> {
  const row = await db.getFirstAsync<{ json_payload: string }>(
    'SELECT json_payload FROM cached_curriculum WHERE id = 1'
  );
  if (!row) {
    throw new Error('cached_curriculum no encontrado');
  }
  return CurriculumSchema.parse(JSON.parse(row.json_payload));
}

export async function getCachedExercisesForLevel(
  db: SQLite.SQLiteDatabase,
  levelId: number
): Promise<BaseExercise[]> {
  const rows = await db.getAllAsync<{ json_payload: string }>(
    'SELECT json_payload FROM cached_exercises WHERE level_id = ? ORDER BY id ASC',
    levelId
  );
  return rows.map((r) => BaseExerciseSchema.parse(JSON.parse(r.json_payload)));
}

export async function getCachedExerciseById(
  db: SQLite.SQLiteDatabase,
  exerciseId: string
): Promise<BaseExercise | null> {
  const row = await db.getFirstAsync<{ json_payload: string }>(
    'SELECT json_payload FROM cached_exercises WHERE id = ?',
    exerciseId
  );
  if (!row) return null;
  return BaseExerciseSchema.parse(JSON.parse(row.json_payload));
}

export async function getCachedNoteForLevel(
  db: SQLite.SQLiteDatabase,
  levelId: number
): Promise<{ markdown: string; updatedAt: string } | null> {
  const row = await db.getFirstAsync<{ markdown_content: string; updated_at: string }>(
    'SELECT markdown_content, updated_at FROM cached_notes WHERE level_id = ?',
    levelId
  );
  if (!row) return null;
  return { markdown: row.markdown_content, updatedAt: row.updated_at };
}

export async function getUnresolvedErrorVault(
  db: SQLite.SQLiteDatabase
): Promise<ErrorVaultEntry[]> {
  const rows = await db.getAllAsync<{
    id: string;
    exercise_id: string;
    level_id: number;
    subtopic_id: string;
    source: 'github' | 'parametric';
    next_review_at: string;
    times_failed: number;
    resolved: number;
  }>('SELECT * FROM error_vault WHERE resolved = 0 ORDER BY next_review_at ASC');

  return rows.map((r) => ({
    id: r.id,
    exerciseId: r.exercise_id,
    levelId: r.level_id,
    subtopicId: r.subtopic_id,
    source: r.source,
    nextReviewAt: r.next_review_at,
    timesFailed: r.times_failed,
    resolved: r.resolved === 1,
  }));
}

export interface RoadmapLevelItem {
  curriculum: CurriculumLevel;
  mastery: LevelMasteryState;
  subtopicProgress: Record<string, SubtopicProgressState>;
  ascension: AscensionEligibility;
  skip: SkipEligibility;
  exerciseCount: number;
  hasNotes: boolean;
}

export async function getRoadmapData(db: SQLite.SQLiteDatabase): Promise<RoadmapLevelItem[]> {
  const nowIso = new Date().toISOString();
  const curriculum = await getCachedCurriculum(db);

  const masteryRows = await db.getAllAsync<{
    level_id: number;
    mastery_points: number;
    status: LevelStatus;
    exam_attempts: number;
    ascension_remediation_needed: number;
    skip_cooldown_until: string | null;
    skip_practice_since_fail: number;
  }>('SELECT * FROM level_mastery ORDER BY level_id ASC');

  const subRows = await db.getAllAsync<{
    level_id: number;
    subtopic_id: string;
    agile_solved: number;
    notebook_solved: number;
    deep_solved: number;
    last_practiced_at: string | null;
  }>('SELECT * FROM subtopic_progress');

  const countRows = await db.getAllAsync<{ level_id: number; cnt: number }>(
    'SELECT level_id, COUNT(*) as cnt FROM cached_exercises GROUP BY level_id'
  );
  const noteRows = await db.getAllAsync<{ level_id: number }>('SELECT level_id FROM cached_notes');

  const masteryMap = new Map(masteryRows.map((m) => [m.level_id, m]));
  const countMap = new Map(countRows.map((c) => [c.level_id, c.cnt]));
  const notesSet = new Set(noteRows.map((n) => n.level_id));

  const progressMap: Record<string, SubtopicProgressState> = {};
  for (const s of subRows) {
    progressMap[subtopicKey(s.level_id, s.subtopic_id)] = {
      levelId: s.level_id,
      subtopicId: s.subtopic_id,
      agileSolved: s.agile_solved,
      notebookSolved: s.notebook_solved,
      deepSolved: s.deep_solved,
      lastPracticedAt: s.last_practiced_at,
    };
  }

  return curriculum.levels.map((lvl) => {
    const m = masteryMap.get(lvl.level);
    const mastery: LevelMasteryState = {
      levelId: lvl.level,
      masteryPoints: m?.mastery_points ?? 0,
      targetMasteryPoints: lvl.targetMasteryPoints,
      status: m?.status ?? (lvl.level === 0 ? 'in_progress' : 'locked'),
      examAttempts: m?.exam_attempts ?? 0,
      ascensionRemediationNeeded: m?.ascension_remediation_needed === 1,
      skipCooldownUntil: m?.skip_cooldown_until ?? null,
      skipPracticeSinceFail: m?.skip_practice_since_fail ?? 0,
    };

    const subtopicIds = lvl.subtopics.map((st) => st.id);
    const ascension = evaluateAscensionEligibility(mastery, subtopicIds, progressMap);
    const skip = evaluateSkipEligibility(mastery, nowIso);

    return {
      curriculum: lvl,
      mastery,
      subtopicProgress: progressMap,
      ascension,
      skip,
      exerciseCount: countMap.get(lvl.level) ?? 0,
      hasNotes: notesSet.has(lvl.level),
    };
  });
}

export async function applySyncedBundle(
  db: SQLite.SQLiteDatabase,
  bundle: ValidatedContentBundle
): Promise<void> {
  const nowIso = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT OR REPLACE INTO cached_curriculum (id, version, json_payload, updated_at) VALUES (1, ?, ?, ?)',
      bundle.curriculum.version,
      JSON.stringify(bundle.curriculum),
      nowIso
    );

    for (const lvl of bundle.curriculum.levels) {
      await db.runAsync(
        `INSERT OR IGNORE INTO level_mastery (
          level_id, mastery_points, status, exam_attempts, ascension_remediation_needed, skip_cooldown_until, skip_practice_since_fail
        ) VALUES (?, 0, ?, 0, 0, NULL, 0)`,
        lvl.level,
        lvl.level === 0 ? 'in_progress' : 'locked'
      );

      for (const st of lvl.subtopics) {
        await db.runAsync(
          `INSERT OR IGNORE INTO subtopic_progress (
            level_id, subtopic_id, agile_solved, notebook_solved, deep_solved, last_practiced_at
          ) VALUES (?, ?, 0, 0, 0, NULL)`,
          lvl.level,
          st.id
        );
      }
    }

    for (const [levelKey, exercises] of Object.entries(bundle.problemsByLevel)) {
      const levelId = Number(levelKey);
      await db.runAsync('DELETE FROM cached_exercises WHERE level_id = ?', levelId);
      for (const ex of exercises) {
        await db.runAsync(
          `INSERT OR REPLACE INTO cached_exercises (
            id, level_id, subtopic_id, difficulty, type, json_payload
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          ex.id,
          levelId,
          ex.subtopicId,
          ex.difficulty,
          ex.type,
          JSON.stringify(ex)
        );
      }
    }

    for (const [levelKey, exam] of Object.entries(bundle.examsByLevel)) {
      await db.runAsync(
        'INSERT OR REPLACE INTO cached_exams (level_id, json_payload, updated_at) VALUES (?, ?, ?)',
        Number(levelKey),
        JSON.stringify(exam),
        nowIso
      );
    }

    for (const [levelKey, markdown] of Object.entries(bundle.notesByLevel)) {
      await db.runAsync(
        'INSERT OR REPLACE INTO cached_notes (level_id, markdown_content, updated_at) VALUES (?, ?, ?)',
        Number(levelKey),
        markdown,
        nowIso
      );
    }

    await db.runAsync(
      'UPDATE user_state SET content_version = ? WHERE id = 1',
      bundle.manifest.version
    );
  });
}
