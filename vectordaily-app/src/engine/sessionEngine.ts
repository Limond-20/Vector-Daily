import type { BaseExercise, CurriculumLevel, Difficulty } from '../types/content';
import { isPhase2InteractiveExercise } from './answerEvaluator';
import { generateParametricExercise, PARAMETRIC_SUBTOPICS_BY_LEVEL } from './parametricGenerator';

export const PHASE2_SUPPORTED_TYPES = [
  'numeric_expression',
  'vector_matrix_fill',
  'notebook_self_eval',
  'multi_step',
] as const;

export interface SessionExerciseSelection {
  exercise: BaseExercise;
  source: 'github' | 'parametric';
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface DailyChallengeOptions {
  dateIso: string;
  levelId: number;
  difficulty: Difficulty;
  cachedExercises: BaseExercise[];
  curriculumLevel?: CurriculumLevel;
}

/**
 * Selects today's deterministic Daily Challenge exercise for the given level and intensity.
 * Prioritizes cached Phase-2 interactive exercises; falls back to deterministic parametric
 * generation for Levels 0..3 when no matching curated exercise exists yet.
 */
export function buildDailyChallengeExercise(
  options: DailyChallengeOptions
): SessionExerciseSelection {
  const phase2Pool = options.cachedExercises.filter(
    (ex) => ex.level === options.levelId && isPhase2InteractiveExercise(ex)
  );
  const diffPool = phase2Pool.filter((ex) => ex.difficulty === options.difficulty);
  const seed = hashString(`${options.dateIso}|${options.levelId}|${options.difficulty}`);

  if (diffPool.length > 0) {
    return {
      exercise: diffPool[seed % diffPool.length]!,
      source: 'github',
    };
  }

  if (options.levelId <= 3 && options.difficulty === 'agile') {
    const subtopics =
      options.curriculumLevel?.subtopics.map((s) => s.id) ??
      PARAMETRIC_SUBTOPICS_BY_LEVEL[options.levelId] ??
      [];
    const subtopicId = subtopics.length > 0 ? subtopics[seed % subtopics.length] : undefined;
    return {
      exercise: generateParametricExercise({ level: options.levelId, subtopicId, seed }),
      source: 'parametric',
    };
  }

  if (phase2Pool.length > 0) {
    return {
      exercise: phase2Pool[seed % phase2Pool.length]!,
      source: 'github',
    };
  }

  return {
    exercise: generateParametricExercise({
      level: Math.min(options.levelId, 3),
      seed,
    }),
    source: 'parametric',
  };
}

export interface PracticeSelectionOptions {
  levelId: number;
  difficulty: Difficulty;
  cachedExercises: BaseExercise[];
  curriculumLevel?: CurriculumLevel;
  coveredSubtopics?: string[];
  excludeIds?: string[];
  seed?: number;
}

/**
 * Picks the next Free Practice exercise:
 * 1. Prioritizes subtopics NOT yet covered (Option C helper).
 * 2. Prefers unseen cached Phase-2 exercises matching `difficulty`.
 * 3. For `agile` on Levels 0..3, seamlessly switches to infinite parametric generation
 *    once cached items are exhausted (or when none exist yet).
 */
export function pickNextPracticeExercise(
  options: PracticeSelectionOptions
): SessionExerciseSelection | null {
  const excluded = new Set(options.excludeIds ?? []);
  const covered = new Set(options.coveredSubtopics ?? []);
  const seedVal = options.seed ?? Date.now();

  const phase2Pool = options.cachedExercises.filter(
    (ex) => ex.level === options.levelId && isPhase2InteractiveExercise(ex)
  );
  const diffPool = phase2Pool.filter((ex) => ex.difficulty === options.difficulty);
  const unseenDiffPool = diffPool.filter((ex) => !excluded.has(ex.id));

  const uncoveredUnseen = unseenDiffPool.filter((ex) => !covered.has(ex.subtopicId));
  if (uncoveredUnseen.length > 0) {
    return {
      exercise: uncoveredUnseen[Math.abs(seedVal) % uncoveredUnseen.length]!,
      source: 'github',
    };
  }

  if (unseenDiffPool.length > 0) {
    return {
      exercise: unseenDiffPool[Math.abs(seedVal) % unseenDiffPool.length]!,
      source: 'github',
    };
  }

  // Agile on Levels 0..3 supports infinite parametric practice
  if (options.levelId <= 3 && options.difficulty === 'agile') {
    const allSubtopics =
      options.curriculumLevel?.subtopics.map((s) => s.id) ??
      PARAMETRIC_SUBTOPICS_BY_LEVEL[options.levelId] ??
      [];
    const missingSubtopics = allSubtopics.filter((id) => !covered.has(id));
    const candidateSubtopics = missingSubtopics.length > 0 ? missingSubtopics : allSubtopics;
    const chosenSubtopic =
      candidateSubtopics.length > 0
        ? candidateSubtopics[Math.abs(seedVal) % candidateSubtopics.length]
        : undefined;
    return {
      exercise: generateParametricExercise({
        level: options.levelId,
        subtopicId: chosenSubtopic,
        seed: seedVal,
      }),
      source: 'parametric',
    };
  }

  const unseenAnyPhase2 = phase2Pool.filter((ex) => !excluded.has(ex.id));
  if (unseenAnyPhase2.length > 0) {
    const uncoveredAny = unseenAnyPhase2.filter((ex) => !covered.has(ex.subtopicId));
    const pool = uncoveredAny.length > 0 ? uncoveredAny : unseenAnyPhase2;
    return {
      exercise: pool[Math.abs(seedVal) % pool.length]!,
      source: 'github',
    };
  }

  // Final fallback: repeat cached exercise or parametric if level <= 3
  if (options.levelId <= 3) {
    const allSubtopics =
      options.curriculumLevel?.subtopics.map((s) => s.id) ??
      PARAMETRIC_SUBTOPICS_BY_LEVEL[options.levelId] ??
      [];
    const missingSubtopics = allSubtopics.filter((id) => !covered.has(id));
    const pool = missingSubtopics.length > 0 ? missingSubtopics : allSubtopics;
    return {
      exercise: generateParametricExercise({
        level: options.levelId,
        subtopicId: pool.length > 0 ? pool[Math.abs(seedVal) % pool.length] : undefined,
        seed: seedVal,
      }),
      source: 'parametric',
    };
  }

  if (diffPool.length > 0) {
    return {
      exercise: diffPool[Math.abs(seedVal) % diffPool.length]!,
      source: 'github',
    };
  }

  return null;
}
