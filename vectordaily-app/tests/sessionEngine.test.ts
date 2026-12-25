import { describe, expect, it } from 'vitest';
import { getSeedContentBundle } from '../src/assets/seed';
import { applyDailyActivity } from '../src/progression/progressionEngine';
import {
  ALL_EXERCISE_TYPES,
  buildDailyChallengeExercise,
  pickNextPracticeExercise,
} from '../src/engine/sessionEngine';
import { isInteractiveExerciseSupported } from '../src/engine/answerEvaluator';

describe('applyDailyActivity — streaks and freezes', () => {
  it('starts streak at 1 and stays idempotent on the same day', () => {
    const first = applyDailyActivity(
      { streak: 0, bestStreak: 0, freezes: 1, lastDailyDate: null },
      '2026-12-25'
    );
    expect(first).toEqual({
      streak: 1,
      bestStreak: 1,
      freezes: 1,
      lastDailyDate: '2026-12-25',
      freezeUsedOnDate: null,
      newlyCompleted: true,
    });

    const repeat = applyDailyActivity(
      { streak: 1, bestStreak: 1, freezes: 1, lastDailyDate: '2026-12-25' },
      '2026-12-25'
    );
    expect(repeat.newlyCompleted).toBe(false);
    expect(repeat.streak).toBe(1);
  });

  it('increments streak on consecutive day and consumes freeze on 1-day gap', () => {
    const consecutive = applyDailyActivity(
      { streak: 3, bestStreak: 5, freezes: 1, lastDailyDate: '2026-12-25' },
      '2026-12-26'
    );
    expect(consecutive.streak).toBe(4);
    expect(consecutive.bestStreak).toBe(5);
    expect(consecutive.freezes).toBe(1);
    expect(consecutive.freezeUsedOnDate).toBeNull();

    const freezeSaved = applyDailyActivity(
      { streak: 4, bestStreak: 5, freezes: 1, lastDailyDate: '2026-12-26' },
      '2026-12-28'
    );
    expect(freezeSaved.streak).toBe(5);
    expect(freezeSaved.freezes).toBe(0);
    expect(freezeSaved.freezeUsedOnDate).toBe('2026-12-27');
  });

  it('resets streak to 1 after multi-day gap or missing freeze', () => {
    const reset = applyDailyActivity(
      { streak: 6, bestStreak: 6, freezes: 0, lastDailyDate: '2026-12-20' },
      '2026-12-22'
    );
    expect(reset.streak).toBe(1);
    expect(reset.bestStreak).toBe(6);
  });
});

describe('sessionEngine — daily & free practice selection', () => {
  it('supports all 8 exercise types from seed content', () => {
    const seed = getSeedContentBundle();
    const l0 = seed.problemsByLevel[0];
    const seenTypes = new Set(l0.map((e) => e.type));
    for (const t of ALL_EXERCISE_TYPES) {
      expect(seenTypes.has(t)).toBe(true);
    }
    expect(l0.every(isInteractiveExerciseSupported)).toBe(true);

    const sel = buildDailyChallengeExercise({
      dateIso: '2026-12-25',
      levelId: 0,
      difficulty: 'agile',
      cachedExercises: l0,
      curriculumLevel: seed.curriculum.levels[0],
    });
    expect(isInteractiveExerciseSupported(sel.exercise)).toBe(true);
    expect(sel.exercise.level).toBe(0);
  });

  it('prioritizes uncovered Option C subtopics, preferredSubtopicId, and parametric Agile', () => {
    const seed = getSeedContentBundle();
    const l0 = seed.problemsByLevel[0];

    const first = pickNextPracticeExercise({
      levelId: 0,
      difficulty: 'agile',
      cachedExercises: l0,
      curriculumLevel: seed.curriculum.levels[0],
      coveredSubtopics: ['signos_jerarquia'],
      excludeIds: [],
      seed: 11,
    });
    expect(first).not.toBeNull();
    expect(first!.exercise.subtopicId).not.toBe('signos_jerarquia');

    const targeted = pickNextPracticeExercise({
      levelId: 0,
      difficulty: 'agile',
      cachedExercises: l0,
      curriculumLevel: seed.curriculum.levels[0],
      preferredSubtopicId: 'exponentes_raices',
      seed: 5,
    });
    expect(targeted).not.toBeNull();
    expect(targeted!.exercise.subtopicId).toBe('exponentes_raices');

    // Exclude all cached agile exercises -> seamlessly switches to parametric
    const cachedAgileIds = l0
      .filter((e) => e.difficulty === 'agile' && isInteractiveExerciseSupported(e))
      .map((e) => e.id);

    const infinite = pickNextPracticeExercise({
      levelId: 0,
      difficulty: 'agile',
      cachedExercises: l0,
      curriculumLevel: seed.curriculum.levels[0],
      coveredSubtopics: ['signos_jerarquia', 'fracciones_algebraicas', 'exponentes_raices'],
      excludeIds: cachedAgileIds,
      seed: 99,
    });
    expect(infinite).not.toBeNull();
    expect(infinite!.source).toBe('parametric');
    expect(infinite!.exercise.subtopicId).toBe('factorizacion_despejes');
  });
});
