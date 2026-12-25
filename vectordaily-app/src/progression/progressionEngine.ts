import type { Difficulty } from '../types/content';

export type LevelStatus = 'locked' | 'in_progress' | 'completed' | 'skipped';
export type SelfEvalOutcome = 'mastered' | 'minor_sign_error' | 'failed';
export type ExerciseSource = 'github' | 'parametric';

export const MAX_LEVEL = 7;

export const DIFFICULTY_REWARDS: Record<Difficulty, { pd: number; xp: number; minutesLabel: string }> = {
  agile: { pd: 15, xp: 15, minutesLabel: '1–3 min' },
  notebook: { pd: 35, xp: 35, minutesLabel: '5–12 min' },
  deep: { pd: 60, xp: 60, minutesLabel: '15–25 min' },
};

export const ASCENSION_PASS_THRESHOLD = 0.8;
export const ASCENSION_PASS_XP_BONUS = 100;

export const SKIP_PASS_THRESHOLD = 0.9;
export const SKIP_COOLDOWN_HOURS = 24;
export const SKIP_REQUIRED_PRACTICE_AFTER_FAIL = 2;

export interface LevelMasteryState {
  levelId: number;
  masteryPoints: number;
  targetMasteryPoints: number;
  status: LevelStatus;
  examAttempts: number;
  ascensionRemediationNeeded: boolean;
  skipCooldownUntil: string | null;
  skipPracticeSinceFail: number;
}

export interface SubtopicProgressState {
  levelId: number;
  subtopicId: string;
  agileSolved: number;
  notebookSolved: number;
  deepSolved: number;
  lastPracticedAt: string | null;
}

export interface ErrorVaultEntry {
  id: string;
  exerciseId: string;
  levelId: number;
  subtopicId: string;
  source: ExerciseSource;
  nextReviewAt: string;
  timesFailed: number;
  resolved: boolean;
}

export interface ProgressionSnapshot {
  currentLevel: number;
  xp: number;
  streak: number;
  levels: Record<number, LevelMasteryState>;
  subtopics: Record<string, SubtopicProgressState>;
  errorVault: ErrorVaultEntry[];
}

export interface RewardOptions {
  selfEvalOutcome?: SelfEvalOutcome;
  isCurrentLevel?: boolean;
  correct?: boolean;
}

export interface RewardResult {
  masteryPoints: number;
  xp: number;
  countsAsSubtopicSolved: boolean;
  suggestReview: boolean;
  addToErrorVault: boolean;
}

export function subtopicKey(levelId: number, subtopicId: string): string {
  return `${levelId}:${subtopicId}`;
}

export function getTotalSolvedForSubtopic(progress?: SubtopicProgressState): number {
  if (!progress) return 0;
  return progress.agileSolved + progress.notebookSolved + progress.deepSolved;
}

export function calculateExerciseReward(
  difficulty: Difficulty,
  options: RewardOptions = {}
): RewardResult {
  const base = DIFFICULTY_REWARDS[difficulty];
  const isCurrentLevel = options.isCurrentLevel ?? true;

  if (options.selfEvalOutcome !== undefined) {
    if (options.selfEvalOutcome === 'mastered') {
      return {
        masteryPoints: isCurrentLevel ? base.pd : 0,
        xp: base.xp,
        countsAsSubtopicSolved: true,
        suggestReview: false,
        addToErrorVault: false,
      };
    }
    if (options.selfEvalOutcome === 'minor_sign_error') {
      return {
        masteryPoints: isCurrentLevel ? Math.ceil(base.pd * 0.5) : 0,
        xp: Math.ceil(base.xp * 0.5),
        countsAsSubtopicSolved: true,
        suggestReview: true,
        addToErrorVault: false,
      };
    }
    return {
      masteryPoints: 0,
      xp: 0,
      countsAsSubtopicSolved: false,
      suggestReview: true,
      addToErrorVault: true,
    };
  }

  const correct = options.correct ?? true;
  if (!correct) {
    return {
      masteryPoints: 0,
      xp: 0,
      countsAsSubtopicSolved: false,
      suggestReview: true,
      addToErrorVault: true,
    };
  }

  return {
    masteryPoints: isCurrentLevel ? base.pd : 0,
    xp: base.xp,
    countsAsSubtopicSolved: true,
    suggestReview: false,
    addToErrorVault: false,
  };
}

export interface ExerciseAttemptInput {
  exerciseId: string;
  levelId: number;
  subtopicId: string;
  difficulty: Difficulty;
  source?: ExerciseSource;
  correct?: boolean;
  selfEvalOutcome?: SelfEvalOutcome;
  nowIso: string;
}

export interface ExerciseAttemptOutput {
  snapshot: ProgressionSnapshot;
  reward: RewardResult;
}

function upsertErrorVaultEntry(
  vault: ErrorVaultEntry[],
  input: {
    exerciseId: string;
    levelId: number;
    subtopicId: string;
    source: ExerciseSource;
    nowIso: string;
  }
): ErrorVaultEntry[] {
  const nextReview = new Date(new Date(input.nowIso).getTime() + 6 * 3600 * 1000).toISOString();
  const idx = vault.findIndex(
    (entry) => entry.exerciseId === input.exerciseId && entry.levelId === input.levelId
  );
  if (idx >= 0) {
    const existing = vault[idx];
    const updated: ErrorVaultEntry = {
      ...existing,
      timesFailed: existing.timesFailed + 1,
      nextReviewAt: nextReview,
      resolved: false,
    };
    return [...vault.slice(0, idx), updated, ...vault.slice(idx + 1)];
  }
  return [
    ...vault,
    {
      id: `err_${input.levelId}_${input.exerciseId}`,
      exerciseId: input.exerciseId,
      levelId: input.levelId,
      subtopicId: input.subtopicId,
      source: input.source,
      nextReviewAt: nextReview,
      timesFailed: 1,
      resolved: false,
    },
  ];
}

export function applyExerciseAttempt(
  state: ProgressionSnapshot,
  attempt: ExerciseAttemptInput
): ExerciseAttemptOutput {
  const levelState = state.levels[attempt.levelId];
  if (!levelState) {
    throw new Error(`Nivel desconocido: ${attempt.levelId}`);
  }

  const isCurrentLevel =
    attempt.levelId === state.currentLevel && levelState.status === 'in_progress';
  const reward = calculateExerciseReward(attempt.difficulty, {
    isCurrentLevel,
    correct: attempt.correct,
    selfEvalOutcome: attempt.selfEvalOutcome,
  });

  const nextLevelState: LevelMasteryState = {
    ...levelState,
    masteryPoints: levelState.masteryPoints + reward.masteryPoints,
    ascensionRemediationNeeded:
      reward.countsAsSubtopicSolved && levelState.ascensionRemediationNeeded
        ? false
        : levelState.ascensionRemediationNeeded,
    skipPracticeSinceFail:
      levelState.skipCooldownUntil !== null && reward.countsAsSubtopicSolved
        ? levelState.skipPracticeSinceFail + 1
        : levelState.skipPracticeSinceFail,
  };

  const sKey = subtopicKey(attempt.levelId, attempt.subtopicId);
  const existingSub = state.subtopics[sKey] ?? {
    levelId: attempt.levelId,
    subtopicId: attempt.subtopicId,
    agileSolved: 0,
    notebookSolved: 0,
    deepSolved: 0,
    lastPracticedAt: null,
  };

  const nextSub: SubtopicProgressState = reward.countsAsSubtopicSolved
    ? {
        ...existingSub,
        agileSolved: existingSub.agileSolved + (attempt.difficulty === 'agile' ? 1 : 0),
        notebookSolved: existingSub.notebookSolved + (attempt.difficulty === 'notebook' ? 1 : 0),
        deepSolved: existingSub.deepSolved + (attempt.difficulty === 'deep' ? 1 : 0),
        lastPracticedAt: attempt.nowIso,
      }
    : {
        ...existingSub,
        lastPracticedAt: attempt.nowIso,
      };

  const nextVault = reward.addToErrorVault
    ? upsertErrorVaultEntry(state.errorVault, {
        exerciseId: attempt.exerciseId,
        levelId: attempt.levelId,
        subtopicId: attempt.subtopicId,
        source: attempt.source ?? 'github',
        nowIso: attempt.nowIso,
      })
    : state.errorVault;

  return {
    snapshot: {
      ...state,
      xp: state.xp + reward.xp,
      levels: {
        ...state.levels,
        [attempt.levelId]: nextLevelState,
      },
      subtopics: {
        ...state.subtopics,
        [sKey]: nextSub,
      },
      errorVault: nextVault,
    },
    reward,
  };
}

export interface AscensionEligibility {
  eligible: boolean;
  masteryPoints: number;
  targetMasteryPoints: number;
  coveredSubtopics: string[];
  missingSubtopics: string[];
  remediationRequired: boolean;
}

export function evaluateAscensionEligibility(
  levelMastery: LevelMasteryState,
  subtopicsInCurriculum: string[],
  subtopicProgressMap: Record<string, SubtopicProgressState>
): AscensionEligibility {
  const coveredSubtopics: string[] = [];
  const missingSubtopics: string[] = [];

  for (const subtopicId of subtopicsInCurriculum) {
    const progress = subtopicProgressMap[subtopicKey(levelMastery.levelId, subtopicId)];
    if (getTotalSolvedForSubtopic(progress) >= 1) {
      coveredSubtopics.push(subtopicId);
    } else {
      missingSubtopics.push(subtopicId);
    }
  }

  const hasEnoughPd = levelMastery.masteryPoints >= levelMastery.targetMasteryPoints;
  const allSubtopicsCovered = missingSubtopics.length === 0 && subtopicsInCurriculum.length > 0;
  const remediationRequired = levelMastery.ascensionRemediationNeeded;

  return {
    eligible:
      levelMastery.status === 'in_progress' &&
      hasEnoughPd &&
      allSubtopicsCovered &&
      !remediationRequired,
    masteryPoints: levelMastery.masteryPoints,
    targetMasteryPoints: levelMastery.targetMasteryPoints,
    coveredSubtopics,
    missingSubtopics,
    remediationRequired,
  };
}

export interface SkipEligibility {
  eligible: boolean;
  reason: 'available' | 'level_not_in_progress' | 'cooldown_active';
  cooldownUntil: string | null;
  practiceRemaining: number;
}

export function evaluateSkipEligibility(
  levelMastery: LevelMasteryState,
  nowIso: string
): SkipEligibility {
  if (levelMastery.status !== 'in_progress') {
    return {
      eligible: false,
      reason: 'level_not_in_progress',
      cooldownUntil: null,
      practiceRemaining: 0,
    };
  }

  if (levelMastery.skipCooldownUntil === null) {
    return {
      eligible: true,
      reason: 'available',
      cooldownUntil: null,
      practiceRemaining: 0,
    };
  }

  const nowMs = new Date(nowIso).getTime();
  const cooldownMs = new Date(levelMastery.skipCooldownUntil).getTime();
  const practiceDone = levelMastery.skipPracticeSinceFail >= SKIP_REQUIRED_PRACTICE_AFTER_FAIL;

  if (nowMs >= cooldownMs || practiceDone) {
    return {
      eligible: true,
      reason: 'available',
      cooldownUntil: null,
      practiceRemaining: 0,
    };
  }

  return {
    eligible: false,
    reason: 'cooldown_active',
    cooldownUntil: levelMastery.skipCooldownUntil,
    practiceRemaining: Math.max(
      0,
      SKIP_REQUIRED_PRACTICE_AFTER_FAIL - levelMastery.skipPracticeSinceFail
    ),
  };
}

export interface ExamAnswerItem {
  exerciseId: string;
  subtopicId: string;
  correct: boolean;
  source?: ExerciseSource;
}

export interface ExamSubmission {
  levelId: number;
  answers: ExamAnswerItem[];
  nowIso: string;
}

export interface AscensionExamOutcome {
  passed: boolean;
  scoreRatio: number;
  xpAwarded: number;
  failedSubtopics: string[];
  snapshot: ProgressionSnapshot;
}

export function evaluateAscensionExamResult(
  state: ProgressionSnapshot,
  submission: ExamSubmission
): AscensionExamOutcome {
  const levelState = state.levels[submission.levelId];
  if (!levelState) {
    throw new Error(`Nivel desconocido: ${submission.levelId}`);
  }

  const total = submission.answers.length;
  const correctCount = submission.answers.filter((a) => a.correct).length;
  const scoreRatio = total > 0 ? correctCount / total : 0;
  const passed = scoreRatio >= ASCENSION_PASS_THRESHOLD;
  const failedItems = submission.answers.filter((a) => !a.correct);
  const failedSubtopics = Array.from(new Set(failedItems.map((a) => a.subtopicId)));

  if (passed) {
    const nextLevels = { ...state.levels };
    nextLevels[submission.levelId] = {
      ...levelState,
      status: 'completed',
      examAttempts: levelState.examAttempts + 1,
      ascensionRemediationNeeded: false,
      skipCooldownUntil: null,
      skipPracticeSinceFail: 0,
    };

    const nextLevelId = Math.min(submission.levelId + 1, MAX_LEVEL);
    if (submission.levelId < MAX_LEVEL && nextLevels[nextLevelId]?.status === 'locked') {
      nextLevels[nextLevelId] = {
        ...nextLevels[nextLevelId],
        status: 'in_progress',
      };
    }

    return {
      passed: true,
      scoreRatio,
      xpAwarded: ASCENSION_PASS_XP_BONUS,
      failedSubtopics,
      snapshot: {
        ...state,
        currentLevel: submission.levelId < MAX_LEVEL ? nextLevelId : submission.levelId,
        xp: state.xp + ASCENSION_PASS_XP_BONUS,
        levels: nextLevels,
      },
    };
  }

  // Failed: preserve masteryPoints (0 PD lost), require 1 reinforcement exercise, push failed items to error vault.
  let nextVault = state.errorVault;
  for (const item of failedItems) {
    nextVault = upsertErrorVaultEntry(nextVault, {
      exerciseId: item.exerciseId,
      levelId: submission.levelId,
      subtopicId: item.subtopicId,
      source: item.source ?? 'github',
      nowIso: submission.nowIso,
    });
  }

  return {
    passed: false,
    scoreRatio,
    xpAwarded: 0,
    failedSubtopics,
    snapshot: {
      ...state,
      levels: {
        ...state.levels,
        [submission.levelId]: {
          ...levelState,
          examAttempts: levelState.examAttempts + 1,
          ascensionRemediationNeeded: true,
        },
      },
      errorVault: nextVault,
    },
  };
}

export interface SkipExamOutcome {
  passed: boolean;
  scoreRatio: number;
  allSubtopicsPassed: boolean;
  recommendedSubtopics: string[];
  cooldownUntil: string | null;
  snapshot: ProgressionSnapshot;
}

export function evaluateSkipExamResult(
  state: ProgressionSnapshot,
  submission: ExamSubmission
): SkipExamOutcome {
  const levelState = state.levels[submission.levelId];
  if (!levelState) {
    throw new Error(`Nivel desconocido: ${submission.levelId}`);
  }

  const total = submission.answers.length;
  const correctCount = submission.answers.filter((a) => a.correct).length;
  const scoreRatio = total > 0 ? correctCount / total : 0;

  const failedItems = submission.answers.filter((a) => !a.correct);
  const recommendedSubtopics = Array.from(new Set(failedItems.map((a) => a.subtopicId)));
  const allSubtopicsPassed = total > 0 && failedItems.length === 0;
  const passed = scoreRatio >= SKIP_PASS_THRESHOLD || allSubtopicsPassed;

  if (passed) {
    const nextLevels = { ...state.levels };
    nextLevels[submission.levelId] = {
      ...levelState,
      status: 'skipped',
      examAttempts: levelState.examAttempts + 1,
      ascensionRemediationNeeded: false,
      skipCooldownUntil: null,
      skipPracticeSinceFail: 0,
    };

    const nextLevelId = Math.min(submission.levelId + 1, MAX_LEVEL);
    if (submission.levelId < MAX_LEVEL && nextLevels[nextLevelId]?.status === 'locked') {
      nextLevels[nextLevelId] = {
        ...nextLevels[nextLevelId],
        status: 'in_progress',
      };
    }

    return {
      passed: true,
      scoreRatio,
      allSubtopicsPassed,
      recommendedSubtopics,
      cooldownUntil: null,
      snapshot: {
        ...state,
        currentLevel: submission.levelId < MAX_LEVEL ? nextLevelId : submission.levelId,
        levels: nextLevels,
      },
    };
  }

  // Failed skip exam: streak is NOT penalized; apply 24h OR 2-practice-exercises cooldown.
  const cooldownUntil = new Date(
    new Date(submission.nowIso).getTime() + SKIP_COOLDOWN_HOURS * 3600 * 1000
  ).toISOString();

  return {
    passed: false,
    scoreRatio,
    allSubtopicsPassed: false,
    recommendedSubtopics,
    cooldownUntil,
    snapshot: {
      ...state,
      streak: state.streak,
      levels: {
        ...state.levels,
        [submission.levelId]: {
          ...levelState,
          examAttempts: levelState.examAttempts + 1,
          skipCooldownUntil: cooldownUntil,
          skipPracticeSinceFail: 0,
        },
      },
    },
  };
}

export interface DailyActivityInput {
  streak: number;
  bestStreak: number;
  freezes: number;
  lastDailyDate: string | null;
}

export interface DailyActivityResult {
  streak: number;
  bestStreak: number;
  freezes: number;
  lastDailyDate: string;
  freezeUsedOnDate: string | null;
  newlyCompleted: boolean;
}

function parseIsoDateUtcMs(dateIso: string): number {
  const [y, m, d] = dateIso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function formatUtcDateIso(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Updates daily streak and freeze usage when the user completes the Daily Challenge.
 * Uses calendar day difference (YYYY-MM-DD in UTC/local date string passed by caller):
 * - Same day: idempotent (newlyCompleted = false).
 * - Consecutive day (diff === 1): streak + 1.
 * - Missed exactly 1 day (diff === 2) with freezes > 0: consumes 1 freeze, preserves & extends streak.
 * - Otherwise: streak resets to 1.
 */
export function applyDailyActivity(
  user: DailyActivityInput,
  todayDateIso: string
): DailyActivityResult {
  const today = todayDateIso.slice(0, 10);
  if (user.lastDailyDate === today) {
    return {
      streak: user.streak,
      bestStreak: user.bestStreak,
      freezes: user.freezes,
      lastDailyDate: today,
      freezeUsedOnDate: null,
      newlyCompleted: false,
    };
  }

  const todayMs = parseIsoDateUtcMs(today);

  if (user.lastDailyDate) {
    const lastMs = parseIsoDateUtcMs(user.lastDailyDate);
    const dayDiff = Math.round((todayMs - lastMs) / (24 * 3600 * 1000));

    if (dayDiff === 1) {
      const nextStreak = user.streak + 1;
      return {
        streak: nextStreak,
        bestStreak: Math.max(user.bestStreak, nextStreak),
        freezes: user.freezes,
        lastDailyDate: today,
        freezeUsedOnDate: null,
        newlyCompleted: true,
      };
    }

    if (dayDiff === 2 && user.freezes > 0) {
      const nextStreak = user.streak + 1;
      const yesterday = formatUtcDateIso(todayMs - 24 * 3600 * 1000);
      return {
        streak: nextStreak,
        bestStreak: Math.max(user.bestStreak, nextStreak),
        freezes: user.freezes - 1,
        lastDailyDate: today,
        freezeUsedOnDate: yesterday,
        newlyCompleted: true,
      };
    }
  }

  return {
    streak: 1,
    bestStreak: Math.max(user.bestStreak, 1),
    freezes: user.freezes,
    lastDailyDate: today,
    freezeUsedOnDate: null,
    newlyCompleted: true,
  };
}

