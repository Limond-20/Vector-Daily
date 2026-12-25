import { describe, expect, it } from 'vitest';
import {
  applyExerciseAttempt,
  calculateExerciseReward,
  evaluateAscensionEligibility,
  evaluateAscensionExamResult,
  evaluateSkipEligibility,
  evaluateSkipExamResult,
  type ProgressionSnapshot,
} from '../src/progression/progressionEngine';

const L0_SUBTOPICS = [
  'signos_jerarquia',
  'fracciones_algebraicas',
  'exponentes_raices',
  'factorizacion_despejes',
];

function createInitialState(): ProgressionSnapshot {
  const levels: ProgressionSnapshot['levels'] = {};
  for (let i = 0; i <= 7; i += 1) {
    levels[i] = {
      levelId: i,
      masteryPoints: 0,
      targetMasteryPoints: 100,
      status: i === 0 ? 'in_progress' : 'locked',
      examAttempts: 0,
      ascensionRemediationNeeded: false,
      skipCooldownUntil: null,
      skipPracticeSinceFail: 0,
    };
  }
  return {
    currentLevel: 0,
    xp: 0,
    streak: 5,
    levels,
    subtopics: {},
    errorVault: [],
  };
}

describe('progressionEngine — rewards & Anki self-eval', () => {
  it('awards exact PD and XP per difficulty', () => {
    expect(calculateExerciseReward('agile')).toEqual({
      masteryPoints: 15,
      xp: 15,
      countsAsSubtopicSolved: true,
      suggestReview: false,
      addToErrorVault: false,
    });
    expect(calculateExerciseReward('notebook')).toEqual({
      masteryPoints: 35,
      xp: 35,
      countsAsSubtopicSolved: true,
      suggestReview: false,
      addToErrorVault: false,
    });
    expect(calculateExerciseReward('deep')).toEqual({
      masteryPoints: 60,
      xp: 60,
      countsAsSubtopicSolved: true,
      suggestReview: false,
      addToErrorVault: false,
    });
  });

  it('applies Anki self-eval rubric on notebook exercises (100% / 50% / 0%)', () => {
    const mastered = calculateExerciseReward('notebook', { selfEvalOutcome: 'mastered' });
    expect(mastered.masteryPoints).toBe(35);
    expect(mastered.addToErrorVault).toBe(false);

    const minor = calculateExerciseReward('notebook', { selfEvalOutcome: 'minor_sign_error' });
    expect(minor.masteryPoints).toBe(18);
    expect(minor.suggestReview).toBe(true);
    expect(minor.countsAsSubtopicSolved).toBe(true);
    expect(minor.addToErrorVault).toBe(false);

    const failed = calculateExerciseReward('notebook', { selfEvalOutcome: 'failed' });
    expect(failed.masteryPoints).toBe(0);
    expect(failed.xp).toBe(0);
    expect(failed.countsAsSubtopicSolved).toBe(false);
    expect(failed.addToErrorVault).toBe(true);
  });

  it('inserts failed exercises into error_vault', () => {
    const state = createInitialState();
    const res = applyExerciseAttempt(state, {
      exerciseId: 'l0_p03_exp_notebook',
      levelId: 0,
      subtopicId: 'exponentes_raices',
      difficulty: 'notebook',
      selfEvalOutcome: 'failed',
      nowIso: '2026-12-25T12:00:00Z',
    });

    expect(res.snapshot.levels[0].masteryPoints).toBe(0);
    expect(res.snapshot.errorVault).toHaveLength(1);
    expect(res.snapshot.errorVault[0].exerciseId).toBe('l0_p03_exp_notebook');
    expect(res.snapshot.errorVault[0].timesFailed).toBe(1);
  });
});

describe('progressionEngine — A + C Ascension rules', () => {
  it('stays locked at 120 PD if only 3 of 4 subtopics are covered', () => {
    let state = createInitialState();
    state = applyExerciseAttempt(state, {
      exerciseId: 'a',
      levelId: 0,
      subtopicId: 'signos_jerarquia',
      difficulty: 'deep',
      nowIso: '2026-12-25T12:00:00Z',
    }).snapshot;
    state = applyExerciseAttempt(state, {
      exerciseId: 'b',
      levelId: 0,
      subtopicId: 'fracciones_algebraicas',
      difficulty: 'notebook',
      nowIso: '2026-12-25T12:05:00Z',
    }).snapshot;
    state = applyExerciseAttempt(state, {
      exerciseId: 'c',
      levelId: 0,
      subtopicId: 'exponentes_raices',
      difficulty: 'notebook',
      nowIso: '2026-12-25T12:10:00Z',
    }).snapshot;

    expect(state.levels[0].masteryPoints).toBe(130);
    const eligibility = evaluateAscensionEligibility(
      state.levels[0],
      L0_SUBTOPICS,
      state.subtopics
    );
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.missingSubtopics).toEqual(['factorizacion_despejes']);
  });

  it('unlocks at >= 100 PD once all 4 subtopics have >= 1 solved exercise', () => {
    let state = createInitialState();
    const attempts = [
      ['signos_jerarquia', 'agile'],
      ['fracciones_algebraicas', 'agile'],
      ['exponentes_raices', 'agile'],
      ['factorizacion_despejes', 'deep'],
    ] as const;

    attempts.forEach(([subtopicId, difficulty], idx) => {
      state = applyExerciseAttempt(state, {
        exerciseId: `ex_${idx}`,
        levelId: 0,
        subtopicId,
        difficulty,
        nowIso: '2026-12-25T12:00:00Z',
      }).snapshot;
    });

    expect(state.levels[0].masteryPoints).toBe(105);
    const eligibility = evaluateAscensionEligibility(
      state.levels[0],
      L0_SUBTOPICS,
      state.subtopics
    );
    expect(eligibility.eligible).toBe(true);
    expect(eligibility.missingSubtopics).toHaveLength(0);
  });

  it('passes Ascension Exam (>= 80%), awards +100 XP, and unlocks Level 1', () => {
    let state = createInitialState();
    state.levels[0].masteryPoints = 100;
    const outcome = evaluateAscensionExamResult(state, {
      levelId: 0,
      nowIso: '2026-12-25T12:30:00Z',
      answers: [
        { exerciseId: 'q1', subtopicId: 'signos_jerarquia', correct: true },
        { exerciseId: 'q2', subtopicId: 'fracciones_algebraicas', correct: true },
        { exerciseId: 'q3', subtopicId: 'factorizacion_despejes', correct: true },
        { exerciseId: 'q4', subtopicId: 'exponentes_raices', correct: true },
        { exerciseId: 'q5', subtopicId: 'signos_jerarquia', correct: false },
      ],
    });

    expect(outcome.passed).toBe(true);
    expect(outcome.scoreRatio).toBe(0.8);
    expect(outcome.xpAwarded).toBe(100);
    expect(outcome.snapshot.levels[0].status).toBe('completed');
    expect(outcome.snapshot.levels[1].status).toBe('in_progress');
    expect(outcome.snapshot.currentLevel).toBe(1);
    expect(outcome.snapshot.xp).toBe(100);
  });

  it('fails Ascension Exam (< 80%), keeps PD, logs error vault, and unlocks retry after 1 reinforcement exercise', () => {
    let state = createInitialState();
    L0_SUBTOPICS.forEach((subtopicId, idx) => {
      state = applyExerciseAttempt(state, {
        exerciseId: `seed_${idx}`,
        levelId: 0,
        subtopicId,
        difficulty: idx === 0 ? 'deep' : 'agile',
        nowIso: '2026-12-25T12:00:00Z',
      }).snapshot;
    });
    const pdBefore = state.levels[0].masteryPoints;

    const fail = evaluateAscensionExamResult(state, {
      levelId: 0,
      nowIso: '2026-12-25T12:30:00Z',
      answers: [
        { exerciseId: 'asc_1', subtopicId: 'signos_jerarquia', correct: true },
        { exerciseId: 'asc_2', subtopicId: 'fracciones_algebraicas', correct: false },
        { exerciseId: 'asc_3', subtopicId: 'factorizacion_despejes', correct: false },
      ],
    });

    expect(fail.passed).toBe(false);
    expect(fail.snapshot.levels[0].masteryPoints).toBe(pdBefore);
    expect(fail.snapshot.errorVault).toHaveLength(2);
    expect(
      evaluateAscensionEligibility(
        fail.snapshot.levels[0],
        L0_SUBTOPICS,
        fail.snapshot.subtopics
      ).eligible
    ).toBe(false);

    // Solve 1 reinforcement exercise -> retry re-unlocks
    const reinforced = applyExerciseAttempt(fail.snapshot, {
      exerciseId: 'reinforce_1',
      levelId: 0,
      subtopicId: 'fracciones_algebraicas',
      difficulty: 'agile',
      nowIso: '2026-12-25T12:45:00Z',
    }).snapshot;

    expect(
      evaluateAscensionEligibility(reinforced.levels[0], L0_SUBTOPICS, reinforced.subtopics)
        .eligible
    ).toBe(true);
  });
});

describe('progressionEngine — Option B Skip Exam rules', () => {
  it('is available at 0 PD and marks level skipped on pass (>= 90% or all subtopics)', () => {
    const state = createInitialState();
    expect(evaluateSkipEligibility(state.levels[0], '2026-12-25T12:00:00Z').eligible).toBe(true);

    const pass = evaluateSkipExamResult(state, {
      levelId: 0,
      nowIso: '2026-12-25T12:00:00Z',
      answers: L0_SUBTOPICS.map((subtopicId, i) => ({
        exerciseId: `skip_${i}`,
        subtopicId,
        correct: true,
      })),
    });

    expect(pass.passed).toBe(true);
    expect(pass.snapshot.levels[0].status).toBe('skipped');
    expect(pass.snapshot.levels[1].status).toBe('in_progress');
    expect(pass.snapshot.currentLevel).toBe(1);
  });

  it('preserves streak on fail and unlocks after 24h OR 2 practiced exercises', () => {
    const state = createInitialState();
    const failTime = '2026-12-25T12:00:00Z';

    const fail = evaluateSkipExamResult(state, {
      levelId: 0,
      nowIso: failTime,
      answers: [
        { exerciseId: 's1', subtopicId: 'signos_jerarquia', correct: true },
        { exerciseId: 's2', subtopicId: 'fracciones_algebraicas', correct: true },
        { exerciseId: 's3', subtopicId: 'exponentes_raices', correct: false },
        { exerciseId: 's4', subtopicId: 'factorizacion_despejes', correct: true },
      ],
    });

    expect(fail.passed).toBe(false);
    expect(fail.snapshot.streak).toBe(5);
    expect(fail.recommendedSubtopics).toEqual(['exponentes_raices']);
    expect(evaluateSkipEligibility(fail.snapshot.levels[0], '2026-12-25T13:00:00Z').eligible).toBe(
      false
    );

    // Path 1: 24 hours elapsed
    expect(evaluateSkipEligibility(fail.snapshot.levels[0], '2026-12-26T12:00:00Z').eligible).toBe(
      true
    );

    // Path 2: 2 exercises practiced before 24h
    const p1 = applyExerciseAttempt(fail.snapshot, {
      exerciseId: 'p1',
      levelId: 0,
      subtopicId: 'exponentes_raices',
      difficulty: 'agile',
      nowIso: '2026-12-25T13:00:00Z',
    }).snapshot;
    expect(evaluateSkipEligibility(p1.levels[0], '2026-12-25T13:05:00Z').eligible).toBe(false);
    expect(evaluateSkipEligibility(p1.levels[0], '2026-12-25T13:05:00Z').practiceRemaining).toBe(
      1
    );

    const p2 = applyExerciseAttempt(p1, {
      exerciseId: 'p2',
      levelId: 0,
      subtopicId: 'exponentes_raices',
      difficulty: 'agile',
      nowIso: '2026-12-25T13:10:00Z',
    }).snapshot;
    expect(evaluateSkipEligibility(p2.levels[0], '2026-12-25T13:15:00Z').eligible).toBe(true);
  });
});
