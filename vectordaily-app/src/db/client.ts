import * as SQLite from 'expo-sqlite';
import {
  BaseExerciseSchema,
  CurriculumSchema,
  ExamFileSchema,
  type BaseExercise,
  type Curriculum,
  type CurriculumLevel,
  type ExamFile,
  type ValidatedContentBundle,
} from '../types/content';
import {
  applyDailyActivity,
  applyExerciseAttempt,
  evaluateAscensionEligibility,
  evaluateAscensionExamResult,
  evaluateSkipEligibility,
  evaluateSkipExamResult,
  MAX_LEVEL,
  subtopicKey,
  type AscensionEligibility,
  type ErrorVaultEntry,
  type ExamAnswerItem,
  type ExerciseSource,
  type LevelMasteryState,
  type LevelStatus,
  type ProgressionSnapshot,
  type RewardResult,
  type SelfEvalOutcome,
  type SkipEligibility,
  type SubtopicProgressState,
} from '../progression/progressionEngine';
import { parseBackupJson, serializeBackup } from './backup';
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

export async function getCachedNoteLevels(db: SQLite.SQLiteDatabase): Promise<number[]> {
  const rows = await db.getAllAsync<{ level_id: number }>(
    'SELECT level_id FROM cached_notes ORDER BY level_id ASC'
  );
  return rows.map((r) => r.level_id);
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

export interface TodayActivityRecord {
  dateIso: string;
  dailyCompleted: boolean;
  problemsSolved: number;
  xpEarned: number;
  freezeUsed: boolean;
}

export async function getTodayActivity(
  db: SQLite.SQLiteDatabase,
  dateIso: string
): Promise<TodayActivityRecord> {
  const day = dateIso.slice(0, 10);
  const row = await db.getFirstAsync<{
    date_iso: string;
    daily_completed: number;
    problems_solved: number;
    xp_earned: number;
    freeze_used: number;
  }>('SELECT * FROM activity_log WHERE date_iso = ?', day);

  return {
    dateIso: day,
    dailyCompleted: row?.daily_completed === 1,
    problemsSolved: row?.problems_solved ?? 0,
    xpEarned: row?.xp_earned ?? 0,
    freezeUsed: row?.freeze_used === 1,
  };
}

export interface RecordAttemptParams {
  exercise: BaseExercise;
  source: ExerciseSource;
  mode: 'daily' | 'practice';
  correct?: boolean;
  selfEvalOutcome?: SelfEvalOutcome;
  nowIso?: string;
}

export interface RecordAttemptResult {
  reward: RewardResult;
  dailyNewlyCompleted: boolean;
  newStreak: number;
  newMasteryPoints: number;
  targetMasteryPoints: number;
  newXp: number;
  freezeConsumed: boolean;
}

export async function recordCompletedAttempt(
  db: SQLite.SQLiteDatabase,
  params: RecordAttemptParams
): Promise<RecordAttemptResult> {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const todayDateIso = nowIso.slice(0, 10);

  const [user, curriculum] = await Promise.all([getUserState(db), getCachedCurriculum(db)]);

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

  const vaultRows = await db.getAllAsync<{
    id: string;
    exercise_id: string;
    level_id: number;
    subtopic_id: string;
    source: ExerciseSource;
    next_review_at: string;
    times_failed: number;
    resolved: number;
  }>('SELECT * FROM error_vault');

  const targetByLevel = new Map(
    curriculum.levels.map((l) => [l.level, l.targetMasteryPoints])
  );

  const levels: ProgressionSnapshot['levels'] = {};
  for (const m of masteryRows) {
    levels[m.level_id] = {
      levelId: m.level_id,
      masteryPoints: m.mastery_points,
      targetMasteryPoints: targetByLevel.get(m.level_id) ?? 100,
      status: m.status,
      examAttempts: m.exam_attempts,
      ascensionRemediationNeeded: m.ascension_remediation_needed === 1,
      skipCooldownUntil: m.skip_cooldown_until,
      skipPracticeSinceFail: m.skip_practice_since_fail,
    };
  }

  const subtopics: ProgressionSnapshot['subtopics'] = {};
  for (const s of subRows) {
    subtopics[subtopicKey(s.level_id, s.subtopic_id)] = {
      levelId: s.level_id,
      subtopicId: s.subtopic_id,
      agileSolved: s.agile_solved,
      notebookSolved: s.notebook_solved,
      deepSolved: s.deep_solved,
      lastPracticedAt: s.last_practiced_at,
    };
  }

  const errorVault: ErrorVaultEntry[] = vaultRows.map((v) => ({
    id: v.id,
    exerciseId: v.exercise_id,
    levelId: v.level_id,
    subtopicId: v.subtopic_id,
    source: v.source,
    nextReviewAt: v.next_review_at,
    timesFailed: v.times_failed,
    resolved: v.resolved === 1,
  }));

  const snapshot: ProgressionSnapshot = {
    currentLevel: user.currentLevel,
    xp: user.xp,
    streak: user.streak,
    levels,
    subtopics,
    errorVault,
  };

  const { snapshot: nextSnapshot, reward } = applyExerciseAttempt(snapshot, {
    exerciseId: params.exercise.id,
    levelId: params.exercise.level,
    subtopicId: params.exercise.subtopicId,
    difficulty: params.exercise.difficulty,
    source: params.source,
    correct: params.correct,
    selfEvalOutcome: params.selfEvalOutcome,
    nowIso,
  });

  const shouldAdvanceDaily = params.mode === 'daily' && reward.countsAsSubtopicSolved;
  const dailyResult = shouldAdvanceDaily
    ? applyDailyActivity(
        {
          streak: user.streak,
          bestStreak: user.bestStreak,
          freezes: user.freezes,
          lastDailyDate: user.lastDailyDate,
        },
        todayDateIso
      )
    : {
        streak: user.streak,
        bestStreak: user.bestStreak,
        freezes: user.freezes,
        lastDailyDate: user.lastDailyDate,
        freezeUsedOnDate: null,
        newlyCompleted: false,
      };

  const updatedLevel = nextSnapshot.levels[params.exercise.level]!;
  const updatedSub = nextSnapshot.subtopics[subtopicKey(params.exercise.level, params.exercise.subtopicId)]!;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE user_state
       SET xp = ?, streak = ?, best_streak = ?, freezes = ?, last_daily_date = ?
       WHERE id = 1`,
      nextSnapshot.xp,
      dailyResult.streak,
      dailyResult.bestStreak,
      dailyResult.freezes,
      dailyResult.lastDailyDate
    );

    await db.runAsync(
      `UPDATE level_mastery
       SET mastery_points = ?, ascension_remediation_needed = ?, skip_practice_since_fail = ?
       WHERE level_id = ?`,
      updatedLevel.masteryPoints,
      updatedLevel.ascensionRemediationNeeded ? 1 : 0,
      updatedLevel.skipPracticeSinceFail,
      params.exercise.level
    );

    await db.runAsync(
      `INSERT OR REPLACE INTO subtopic_progress (
        level_id, subtopic_id, agile_solved, notebook_solved, deep_solved, last_practiced_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      updatedSub.levelId,
      updatedSub.subtopicId,
      updatedSub.agileSolved,
      updatedSub.notebookSolved,
      updatedSub.deepSolved,
      updatedSub.lastPracticedAt
    );

    if (reward.addToErrorVault) {
      const vaultEntry = nextSnapshot.errorVault.find(
        (e) => e.exerciseId === params.exercise.id && e.levelId === params.exercise.level
      );
      if (vaultEntry) {
        await db.runAsync(
          `INSERT OR REPLACE INTO error_vault (
            id, exercise_id, level_id, subtopic_id, source, next_review_at, times_failed, resolved
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
          vaultEntry.id,
          vaultEntry.exerciseId,
          vaultEntry.levelId,
          vaultEntry.subtopicId,
          vaultEntry.source,
          vaultEntry.nextReviewAt,
          vaultEntry.timesFailed
        );
      }
    } else if (reward.countsAsSubtopicSolved) {
      await db.runAsync(
        'UPDATE error_vault SET resolved = 1 WHERE exercise_id = ? AND level_id = ?',
        params.exercise.id,
        params.exercise.level
      );
    }

    const existingActivity = await db.getFirstAsync<{
      daily_completed: number;
      problems_solved: number;
      xp_earned: number;
      freeze_used: number;
    }>('SELECT * FROM activity_log WHERE date_iso = ?', todayDateIso);

    await db.runAsync(
      `INSERT OR REPLACE INTO activity_log (
        date_iso, daily_completed, problems_solved, xp_earned, freeze_used
      ) VALUES (?, ?, ?, ?, ?)`,
      todayDateIso,
      existingActivity?.daily_completed === 1 || shouldAdvanceDaily ? 1 : 0,
      (existingActivity?.problems_solved ?? 0) + 1,
      (existingActivity?.xp_earned ?? 0) + reward.xp,
      existingActivity?.freeze_used ?? 0
    );

    if (dailyResult.freezeUsedOnDate) {
      const prevRow = await db.getFirstAsync<{
        daily_completed: number;
        problems_solved: number;
        xp_earned: number;
      }>('SELECT * FROM activity_log WHERE date_iso = ?', dailyResult.freezeUsedOnDate);

      await db.runAsync(
        `INSERT OR REPLACE INTO activity_log (
          date_iso, daily_completed, problems_solved, xp_earned, freeze_used
        ) VALUES (?, ?, ?, ?, 1)`,
        dailyResult.freezeUsedOnDate,
        prevRow?.daily_completed ?? 0,
        prevRow?.problems_solved ?? 0,
        prevRow?.xp_earned ?? 0
      );
    }
  });

  return {
    reward,
    dailyNewlyCompleted: dailyResult.newlyCompleted,
    newStreak: dailyResult.streak,
    newMasteryPoints: updatedLevel.masteryPoints,
    targetMasteryPoints: updatedLevel.targetMasteryPoints,
    newXp: nextSnapshot.xp,
    freezeConsumed: dailyResult.freezeUsedOnDate !== null,
  };
}

export async function getCachedExamForLevel(
  db: SQLite.SQLiteDatabase,
  levelId: number
): Promise<ExamFile | null> {
  const row = await db.getFirstAsync<{ json_payload: string }>(
    'SELECT json_payload FROM cached_exams WHERE level_id = ?',
    levelId
  );
  if (!row) return null;
  return ExamFileSchema.parse(JSON.parse(row.json_payload));
}

export interface RecordExamParams {
  levelId: number;
  examType: 'ascension' | 'skip';
  answers: ExamAnswerItem[];
  nowIso?: string;
}

export interface RecordExamResult {
  examType: 'ascension' | 'skip';
  passed: boolean;
  scoreRatio: number;
  xpAwarded: number;
  freezeAwarded: boolean;
  failedSubtopics: string[];
  recommendedSubtopics: string[];
  cooldownUntil: string | null;
  nextLevelId: number;
}

export async function recordExamSubmission(
  db: SQLite.SQLiteDatabase,
  params: RecordExamParams
): Promise<RecordExamResult> {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const [user, curriculum] = await Promise.all([getUserState(db), getCachedCurriculum(db)]);

  const masteryRows = await db.getAllAsync<{
    level_id: number;
    mastery_points: number;
    status: LevelStatus;
    exam_attempts: number;
    ascension_remediation_needed: number;
    skip_cooldown_until: string | null;
    skip_practice_since_fail: number;
  }>('SELECT * FROM level_mastery ORDER BY level_id ASC');

  const vaultRows = await db.getAllAsync<{
    id: string;
    exercise_id: string;
    level_id: number;
    subtopic_id: string;
    source: ExerciseSource;
    next_review_at: string;
    times_failed: number;
    resolved: number;
  }>('SELECT * FROM error_vault');

  const targetByLevel = new Map(
    curriculum.levels.map((l) => [l.level, l.targetMasteryPoints])
  );

  const levels: ProgressionSnapshot['levels'] = {};
  for (const m of masteryRows) {
    levels[m.level_id] = {
      levelId: m.level_id,
      masteryPoints: m.mastery_points,
      targetMasteryPoints: targetByLevel.get(m.level_id) ?? 100,
      status: m.status,
      examAttempts: m.exam_attempts,
      ascensionRemediationNeeded: m.ascension_remediation_needed === 1,
      skipCooldownUntil: m.skip_cooldown_until,
      skipPracticeSinceFail: m.skip_practice_since_fail,
    };
  }

  const snapshot: ProgressionSnapshot = {
    currentLevel: user.currentLevel,
    xp: user.xp,
    streak: user.streak,
    levels,
    subtopics: {},
    errorVault: vaultRows.map((v) => ({
      id: v.id,
      exerciseId: v.exercise_id,
      levelId: v.level_id,
      subtopicId: v.subtopic_id,
      source: v.source,
      nextReviewAt: v.next_review_at,
      timesFailed: v.times_failed,
      resolved: v.resolved === 1,
    })),
  };

  let passed = false;
  let scoreRatio = 0;
  let xpAwarded = 0;
  let freezeAwarded = false;
  let failedSubtopics: string[] = [];
  let recommendedSubtopics: string[] = [];
  let cooldownUntil: string | null = null;
  let nextSnapshot = snapshot;

  if (params.examType === 'ascension') {
    const out = evaluateAscensionExamResult(snapshot, {
      levelId: params.levelId,
      answers: params.answers,
      nowIso,
    });
    passed = out.passed;
    scoreRatio = out.scoreRatio;
    xpAwarded = out.xpAwarded;
    failedSubtopics = out.failedSubtopics;
    recommendedSubtopics = out.failedSubtopics;
    nextSnapshot = out.snapshot;
    if (passed && user.freezes < 3) {
      freezeAwarded = true;
    }
  } else {
    const out = evaluateSkipExamResult(snapshot, {
      levelId: params.levelId,
      answers: params.answers,
      nowIso,
    });
    passed = out.passed;
    scoreRatio = out.scoreRatio;
    failedSubtopics = out.recommendedSubtopics;
    recommendedSubtopics = out.recommendedSubtopics;
    cooldownUntil = out.cooldownUntil;
    nextSnapshot = out.snapshot;
  }

  const nextFreezes = freezeAwarded ? Math.min(3, user.freezes + 1) : user.freezes;
  const updatedCurrent = nextSnapshot.levels[params.levelId]!;
  const unlockedId = Math.min(params.levelId + 1, MAX_LEVEL);
  const updatedNext = nextSnapshot.levels[unlockedId];

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE user_state SET current_level = ?, xp = ?, freezes = ? WHERE id = 1',
      nextSnapshot.currentLevel,
      nextSnapshot.xp,
      nextFreezes
    );

    await db.runAsync(
      `UPDATE level_mastery
       SET status = ?, exam_attempts = ?, ascension_remediation_needed = ?, skip_cooldown_until = ?, skip_practice_since_fail = ?
       WHERE level_id = ?`,
      updatedCurrent.status,
      updatedCurrent.examAttempts,
      updatedCurrent.ascensionRemediationNeeded ? 1 : 0,
      updatedCurrent.skipCooldownUntil,
      updatedCurrent.skipPracticeSinceFail,
      params.levelId
    );

    if (params.levelId < MAX_LEVEL && updatedNext) {
      await db.runAsync(
        'UPDATE level_mastery SET status = ? WHERE level_id = ?',
        updatedNext.status,
        unlockedId
      );
    }

    if (params.examType === 'ascension' && !passed) {
      const failedIds = new Set(params.answers.filter((a) => !a.correct).map((a) => a.exerciseId));
      for (const entry of nextSnapshot.errorVault) {
        if (entry.levelId === params.levelId && failedIds.has(entry.exerciseId)) {
          await db.runAsync(
            `INSERT OR REPLACE INTO error_vault (
              id, exercise_id, level_id, subtopic_id, source, next_review_at, times_failed, resolved
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
            entry.id,
            entry.exerciseId,
            entry.levelId,
            entry.subtopicId,
            entry.source,
            entry.nextReviewAt,
            entry.timesFailed
          );
        }
      }
    }
  });

  return {
    examType: params.examType,
    passed,
    scoreRatio,
    xpAwarded,
    freezeAwarded,
    failedSubtopics,
    recommendedSubtopics,
    cooldownUntil,
    nextLevelId: nextSnapshot.currentLevel,
  };
}

export async function updateDailyReminderTime(
  db: SQLite.SQLiteDatabase,
  hhmm: string
): Promise<void> {
  await db.runAsync('UPDATE user_state SET daily_reminder_time = ? WHERE id = 1', hhmm);
}

export async function exportProgressBackup(db: SQLite.SQLiteDatabase): Promise<string> {
  const user = await getUserState(db);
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
  }>('SELECT * FROM subtopic_progress ORDER BY level_id ASC, subtopic_id ASC');

  const vaultRows = await db.getAllAsync<{
    id: string;
    exercise_id: string;
    level_id: number;
    subtopic_id: string;
    source: ExerciseSource;
    next_review_at: string;
    times_failed: number;
    resolved: number;
  }>('SELECT * FROM error_vault ORDER BY id ASC');

  const activityRows = await db.getAllAsync<{
    date_iso: string;
    daily_completed: number;
    problems_solved: number;
    xp_earned: number;
    freeze_used: number;
  }>('SELECT * FROM activity_log ORDER BY date_iso ASC');

  return serializeBackup({
    format: 'vectordaily-backup-v1',
    exportedAt: new Date().toISOString(),
    userState: {
      currentLevel: user.currentLevel,
      xp: user.xp,
      streak: user.streak,
      bestStreak: user.bestStreak,
      freezes: user.freezes,
      lastDailyDate: user.lastDailyDate,
      dailyReminderTime: user.dailyReminderTime,
      contentVersion: user.contentVersion,
    },
    levelMastery: masteryRows.map((m) => ({
      levelId: m.level_id,
      masteryPoints: m.mastery_points,
      status: m.status,
      examAttempts: m.exam_attempts,
      ascensionRemediationNeeded: m.ascension_remediation_needed === 1,
      skipCooldownUntil: m.skip_cooldown_until,
      skipPracticeSinceFail: m.skip_practice_since_fail,
    })),
    subtopicProgress: subRows.map((s) => ({
      levelId: s.level_id,
      subtopicId: s.subtopic_id,
      agileSolved: s.agile_solved,
      notebookSolved: s.notebook_solved,
      deepSolved: s.deep_solved,
      lastPracticedAt: s.last_practiced_at,
    })),
    errorVault: vaultRows.map((v) => ({
      id: v.id,
      exerciseId: v.exercise_id,
      levelId: v.level_id,
      subtopicId: v.subtopic_id,
      source: v.source,
      nextReviewAt: v.next_review_at,
      timesFailed: v.times_failed,
      resolved: v.resolved === 1,
    })),
    activityLog: activityRows.map((a) => ({
      dateIso: a.date_iso,
      dailyCompleted: a.daily_completed === 1,
      problemsSolved: a.problems_solved,
      xpEarned: a.xp_earned,
      freezeUsed: a.freeze_used === 1,
    })),
  });
}

export async function importProgressBackup(
  db: SQLite.SQLiteDatabase,
  jsonText: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = parseBackupJson(jsonText);
  if (!parsed.ok) {
    return parsed;
  }
  const b = parsed.data;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE user_state
       SET current_level = ?, xp = ?, streak = ?, best_streak = ?, freezes = ?,
           last_daily_date = ?, daily_reminder_time = ?
       WHERE id = 1`,
      b.userState.currentLevel,
      b.userState.xp,
      b.userState.streak,
      b.userState.bestStreak,
      b.userState.freezes,
      b.userState.lastDailyDate,
      b.userState.dailyReminderTime
    );

    await db.runAsync('DELETE FROM level_mastery');
    for (const m of b.levelMastery) {
      await db.runAsync(
        `INSERT INTO level_mastery (
          level_id, mastery_points, status, exam_attempts, ascension_remediation_needed, skip_cooldown_until, skip_practice_since_fail
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        m.levelId,
        m.masteryPoints,
        m.status,
        m.examAttempts,
        m.ascensionRemediationNeeded ? 1 : 0,
        m.skipCooldownUntil,
        m.skipPracticeSinceFail
      );
    }

    await db.runAsync('DELETE FROM subtopic_progress');
    for (const s of b.subtopicProgress) {
      await db.runAsync(
        `INSERT INTO subtopic_progress (
          level_id, subtopic_id, agile_solved, notebook_solved, deep_solved, last_practiced_at
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        s.levelId,
        s.subtopicId,
        s.agileSolved,
        s.notebookSolved,
        s.deepSolved,
        s.lastPracticedAt
      );
    }

    await db.runAsync('DELETE FROM error_vault');
    for (const v of b.errorVault) {
      await db.runAsync(
        `INSERT INTO error_vault (
          id, exercise_id, level_id, subtopic_id, source, next_review_at, times_failed, resolved
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        v.id,
        v.exerciseId,
        v.levelId,
        v.subtopicId,
        v.source,
        v.nextReviewAt,
        v.timesFailed,
        v.resolved ? 1 : 0
      );
    }

    await db.runAsync('DELETE FROM activity_log');
    for (const a of b.activityLog) {
      await db.runAsync(
        `INSERT INTO activity_log (
          date_iso, daily_completed, problems_solved, xp_earned, freeze_used
        ) VALUES (?, ?, ?, ?, ?)`,
        a.dateIso,
        a.dailyCompleted ? 1 : 0,
        a.problemsSolved,
        a.xpEarned,
        a.freezeUsed ? 1 : 0
      );
    }
  });

  return { ok: true };
}

