import type { BaseExercise, CurriculumLevel, ExamFile } from '../types/content';
import { createRng, generateParametricExercise } from './parametricGenerator';

export type ExamType = 'ascension' | 'skip';

export interface ExamQuestionItem {
  exercise: BaseExercise;
  source: 'github' | 'parametric';
}

export interface BuildExamOptions {
  levelId: number;
  examType: ExamType;
  cachedExam: ExamFile | null;
  curriculumLevel: CurriculumLevel;
  seed?: number;
}

function deterministicShuffle<T>(items: T[], seed?: number): T[] {
  const arr = [...items];
  const rng = createRng(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Builds an exam question list:
 * - Ascension (A + C): 3 problems (from cached exam pool, or parametric across 3 subtopics for L0..L3).
 * - Skip (Option B): 1 problem per subtopic in the level (4 problems total).
 */
export function buildExamSession(options: BuildExamOptions): ExamQuestionItem[] | null {
  const { levelId, examType, cachedExam, curriculumLevel, seed } = options;

  if (examType === 'ascension') {
    if (cachedExam && cachedExam.ascensionPool.length >= 3) {
      const pool =
        cachedExam.ascensionPool.length > 3
          ? deterministicShuffle(cachedExam.ascensionPool, seed).slice(0, 3)
          : cachedExam.ascensionPool.slice(0, 3);
      return pool.map((exercise) => ({ exercise, source: 'github' }));
    }

    if (levelId <= 3) {
      const subtopics = deterministicShuffle(
        curriculumLevel.subtopics.map((s) => s.id),
        seed
      ).slice(0, 3);
      return subtopics.map((subtopicId, idx) => ({
        exercise: generateParametricExercise({
          level: levelId,
          subtopicId,
          seed: (seed ?? Date.now()) + idx * 131,
        }),
        source: 'parametric',
      }));
    }

    return null;
  }

  // Skip exam (Option B): 1 question per subtopic
  if (cachedExam && cachedExam.skipPool.length > 0) {
    const chosen: ExamQuestionItem[] = [];
    const usedIds = new Set<string>();

    for (const st of curriculumLevel.subtopics) {
      const matches = cachedExam.skipPool.filter(
        (ex) => ex.subtopicId === st.id && !usedIds.has(ex.id)
      );
      if (matches.length > 0) {
        const picked = deterministicShuffle(matches, seed)[0]!;
        usedIds.add(picked.id);
        chosen.push({ exercise: picked, source: 'github' });
      } else if (levelId <= 3) {
        chosen.push({
          exercise: generateParametricExercise({
            level: levelId,
            subtopicId: st.id,
            seed: (seed ?? Date.now()) + chosen.length * 197,
          }),
          source: 'parametric',
        });
      }
    }

    if (chosen.length >= curriculumLevel.subtopics.length) {
      return chosen;
    }
  }

  if (levelId <= 3) {
    return curriculumLevel.subtopics.map((st, idx) => ({
      exercise: generateParametricExercise({
        level: levelId,
        subtopicId: st.id,
        seed: (seed ?? Date.now()) + idx * 257,
      }),
      source: 'parametric',
    }));
  }

  return null;
}
