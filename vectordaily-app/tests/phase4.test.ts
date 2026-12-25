import { describe, expect, it } from 'vitest';
import { getSeedContentBundle } from '../src/assets/seed';
import { buildExamSession } from '../src/engine/examEngine';
import { parseBackupJson, serializeBackup, type BackupPayload } from '../src/db/backup';
import { parseReminderTime } from '../src/notifications/reminderTime';

describe('examEngine — buildExamSession (Ascension & Skip)', () => {
  it('builds 3-question Ascension and 4-question Skip exams from cached exam files', () => {
    const seed = getSeedContentBundle();
    const l0 = seed.curriculum.levels[0]!;
    const exam0 = seed.examsByLevel[0]!;

    const asc = buildExamSession({
      levelId: 0,
      examType: 'ascension',
      cachedExam: exam0,
      curriculumLevel: l0,
      seed: 10,
    });
    expect(asc).not.toBeNull();
    expect(asc!).toHaveLength(3);
    expect(asc!.every((q) => q.source === 'github')).toBe(true);

    const skip = buildExamSession({
      levelId: 0,
      examType: 'skip',
      cachedExam: exam0,
      curriculumLevel: l0,
      seed: 10,
    });
    expect(skip).not.toBeNull();
    expect(skip!).toHaveLength(4);
    const covered = new Set(skip!.map((q) => q.exercise.subtopicId));
    for (const st of l0.subtopics) {
      expect(covered.has(st.id)).toBe(true);
    }
  });

  it('builds parametric fallback exams for Levels 2 and 3 when no cached exam exists', () => {
    const seed = getSeedContentBundle();
    const l2 = seed.curriculum.levels[2]!;

    const asc = buildExamSession({
      levelId: 2,
      examType: 'ascension',
      cachedExam: null,
      curriculumLevel: l2,
      seed: 42,
    });
    expect(asc).not.toBeNull();
    expect(asc!).toHaveLength(3);
    expect(asc!.every((q) => q.source === 'parametric')).toBe(true);

    const skip = buildExamSession({
      levelId: 2,
      examType: 'skip',
      cachedExam: null,
      curriculumLevel: l2,
      seed: 42,
    });
    expect(skip).not.toBeNull();
    expect(skip!).toHaveLength(4);
    expect(new Set(skip!.map((q) => q.exercise.subtopicId)).size).toBe(4);
  });
});

describe('backup — JSON export/restore validation', () => {
  const sample: BackupPayload = {
    format: 'vectordaily-backup-v1',
    exportedAt: '2026-12-25T18:00:00Z',
    userState: {
      currentLevel: 1,
      xp: 250,
      streak: 4,
      bestStreak: 7,
      freezes: 2,
      lastDailyDate: '2026-12-25',
      dailyReminderTime: '20:00',
      contentVersion: '1.0.0',
    },
    levelMastery: [
      {
        levelId: 0,
        masteryPoints: 105,
        status: 'completed',
        examAttempts: 1,
        ascensionRemediationNeeded: false,
        skipCooldownUntil: null,
        skipPracticeSinceFail: 0,
      },
    ],
    subtopicProgress: [
      {
        levelId: 0,
        subtopicId: 'signos_jerarquia',
        agileSolved: 2,
        notebookSolved: 1,
        deepSolved: 0,
        lastPracticedAt: '2026-12-25T18:00:00Z',
      },
    ],
    errorVault: [],
    activityLog: [
      {
        dateIso: '2026-12-25',
        dailyCompleted: true,
        problemsSolved: 3,
        xpEarned: 65,
        freezeUsed: false,
      },
    ],
  };

  it('round-trips a valid backup JSON cleanly', () => {
    const json = serializeBackup(sample);
    const parsed = parseBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data).toEqual(sample);
  });

  it('rejects malformed JSON, wrong format, and out-of-range fields', () => {
    expect(parseBackupJson('{bad').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ ...sample, format: 'other' })).ok).toBe(false);
    expect(
      parseBackupJson(
        JSON.stringify({
          ...sample,
          userState: { ...sample.userState, currentLevel: 9 },
        })
      ).ok
    ).toBe(false);
    expect(
      parseBackupJson(
        JSON.stringify({
          ...sample,
          activityLog: [{ ...sample.activityLog[0], dateIso: '25-12-2026' }],
        })
      ).ok
    ).toBe(false);
    expect(
      parseBackupJson(
        JSON.stringify({
          ...sample,
          userState: { ...sample.userState, dailyReminderTime: '25:99' },
        })
      ).ok
    ).toBe(false);
  });
});

describe('reminderTime — HH:MM parsing', () => {
  it('accepts valid 24h times and rejects invalid values', () => {
    expect(parseReminderTime('8:05')).toEqual({ hour: 8, minute: 5, formatted: '08:05' });
    expect(parseReminderTime('20:30')).toEqual({ hour: 20, minute: 30, formatted: '20:30' });
    expect(parseReminderTime('00:00')).toEqual({ hour: 0, minute: 0, formatted: '00:00' });
    expect(parseReminderTime('23:59')).toEqual({ hour: 23, minute: 59, formatted: '23:59' });

    expect(parseReminderTime('24:00')).toBeNull();
    expect(parseReminderTime('12:60')).toBeNull();
    expect(parseReminderTime('abc')).toBeNull();
  });
});
