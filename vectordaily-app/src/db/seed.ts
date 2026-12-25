import type { SQLiteDatabase } from 'expo-sqlite';
import { getSeedContentBundle } from '../assets/seed';
import { CREATE_TABLES_SQL } from './schema';

/**
 * Ensures the SQLite schema exists and hydrates initial offline state from
 * bundled seed content (Curriculum 0..7, Levels 0 and 1 exercises/exams/notes).
 * Idempotent: safe to run on every app launch.
 */
export async function initializeAndSeedDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(CREATE_TABLES_SQL);

  const seed = getSeedContentBundle();
  const nowIso = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    const existingUser = await db.getFirstAsync<{ id: number; content_version: string }>(
      'SELECT id, content_version FROM user_state WHERE id = 1'
    );

    if (!existingUser) {
      await db.runAsync(
        `INSERT INTO user_state (
          id, current_level, xp, streak, best_streak, freezes, last_daily_date, daily_reminder_time, content_version
        ) VALUES (1, 0, 0, 0, 0, 1, NULL, '20:00', ?)`,
        seed.manifest.version
      );
    }

    for (const lvl of seed.curriculum.levels) {
      const initialStatus = lvl.level === 0 ? 'in_progress' : 'locked';
      await db.runAsync(
        `INSERT OR IGNORE INTO level_mastery (
          level_id, mastery_points, status, exam_attempts, ascension_remediation_needed, skip_cooldown_until, skip_practice_since_fail
        ) VALUES (?, 0, ?, 0, 0, NULL, 0)`,
        lvl.level,
        initialStatus
      );

      for (const sub of lvl.subtopics) {
        await db.runAsync(
          `INSERT OR IGNORE INTO subtopic_progress (
            level_id, subtopic_id, agile_solved, notebook_solved, deep_solved, last_practiced_at
          ) VALUES (?, ?, 0, 0, 0, NULL)`,
          lvl.level,
          sub.id
        );
      }
    }

    // Seed curriculum, exercises, exams, and notes only if nothing cached yet
    const existingCurriculum = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM cached_curriculum WHERE id = 1'
    );
    if (!existingCurriculum) {
      await db.runAsync(
        'INSERT INTO cached_curriculum (id, version, json_payload, updated_at) VALUES (1, ?, ?, ?)',
        seed.curriculum.version,
        JSON.stringify(seed.curriculum),
        nowIso
      );
    }

    const exerciseCount = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM cached_exercises'
    );
    if (!exerciseCount || exerciseCount.cnt === 0) {
      for (const [levelKey, exercises] of Object.entries(seed.problemsByLevel)) {
        const levelId = Number(levelKey);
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
    }

    const examCount = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM cached_exams'
    );
    if (!examCount || examCount.cnt === 0) {
      for (const [levelKey, exam] of Object.entries(seed.examsByLevel)) {
        await db.runAsync(
          'INSERT OR REPLACE INTO cached_exams (level_id, json_payload, updated_at) VALUES (?, ?, ?)',
          Number(levelKey),
          JSON.stringify(exam),
          nowIso
        );
      }
    }

    const notesCount = await db.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM cached_notes'
    );
    if (!notesCount || notesCount.cnt === 0) {
      for (const [levelKey, markdown] of Object.entries(seed.notesByLevel)) {
        await db.runAsync(
          'INSERT OR REPLACE INTO cached_notes (level_id, markdown_content, updated_at) VALUES (?, ?, ?)',
          Number(levelKey),
          markdown,
          nowIso
        );
      }
    }
  });
}
