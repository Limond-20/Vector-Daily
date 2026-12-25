import { describe, expect, it } from 'vitest';
import { BaseExerciseSchema } from '../src/types/content';
import {
  evaluateMultiStepItem,
  evaluateNumericExpression,
  evaluateVectorMatrixFill,
} from '../src/engine/answerEvaluator';
import {
  generateParametricExercise,
  PARAMETRIC_SUBTOPICS_BY_LEVEL,
} from '../src/engine/parametricGenerator';

describe('parametricGenerator — Levels 0..3 (16 subtopics)', () => {
  it('generates valid Zod-compliant exercises whose expected answers evaluate as correct', () => {
    for (let level = 0; level <= 3; level += 1) {
      const subtopics = PARAMETRIC_SUBTOPICS_BY_LEVEL[level]!;
      expect(subtopics).toHaveLength(4);

      for (const subtopicId of subtopics) {
        for (let seed = 1; seed <= 5; seed += 1) {
          const ex = generateParametricExercise({ level, subtopicId, seed: level * 100 + seed });
          const parsed = BaseExerciseSchema.safeParse(ex);
          expect(parsed.success, `Failed schema for L${level}/${subtopicId}/s${seed}`).toBe(true);
          expect(ex.level).toBe(level);
          expect(ex.subtopicId).toBe(subtopicId);
          expect(ex.difficulty).toBe('agile');

          if (ex.payload.kind === 'numeric_expression') {
            const evalRes = evaluateNumericExpression(ex.payload, ex.payload.acceptedAnswers[0]!);
            expect(evalRes.correct).toBe(true);
          } else if (ex.payload.kind === 'vector_matrix_fill') {
            const evalRes = evaluateVectorMatrixFill(ex.payload, ex.payload.expectedGrid);
            expect(evalRes.correct).toBe(true);
          } else if (ex.payload.kind === 'multi_step') {
            for (const step of ex.payload.steps) {
              const expectedInput = Array.isArray(step.expected)
                ? step.expected.join(', ')
                : step.expected;
              expect(evaluateMultiStepItem(step, expectedInput)).toBe(true);
            }
          }
        }
      }
    }
  });

  it('produces deterministic output for identical seeds', () => {
    const a = generateParametricExercise({ level: 2, subtopicId: 'producto_punto_angulo', seed: 42 });
    const b = generateParametricExercise({ level: 2, subtopicId: 'producto_punto_angulo', seed: 42 });
    expect(a).toEqual(b);
  });
});
