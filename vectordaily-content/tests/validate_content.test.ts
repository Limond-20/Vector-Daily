import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BaseExerciseSchema,
  checkLatexBracesBalanced,
  validateContentBundle,
  type ExerciseType,
} from '../schemas/content.schema.js';
import { loadAndValidateContentDir } from '../scripts/validate_content.js';

const CONTENT_ROOT = resolve(import.meta.dirname, '..');

const ALL_EXERCISE_TYPES: ExerciseType[] = [
  'numeric_expression',
  'vector_matrix_fill',
  'notebook_self_eval',
  'multi_step',
  'find_the_error',
  'order_steps',
  'visual_conceptual',
  'code_bridge',
];

function makeBase(overrides: Record<string, unknown> = {}) {
  return {
    id: 'test_ex_01',
    level: 0,
    subtopicId: 'signos_jerarquia',
    difficulty: 'agile',
    type: 'numeric_expression',
    title: 'Test exercise',
    statementLatex: '2 + 2',
    aiContext: 'Contexto de prueba en IA',
    hintsLatex: ['Suma los números'],
    solutionStepsLatex: ['2 + 2 = 4'],
    estimatedMinutes: 2,
    payload: {
      kind: 'numeric_expression',
      acceptedAnswers: ['4'],
      numericValue: 4,
      tolerance: 0.01,
    },
    ...overrides,
  };
}

describe('vectordaily-content repository bundle', () => {
  it('passes full cross-file validation on disk', () => {
    const result = loadAndValidateContentDir(CONTENT_ROOT);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.curriculum.levels).toHaveLength(8);
    expect(result.data.problemsByLevel[0]).toHaveLength(8);
    expect(result.data.problemsByLevel[1]).toHaveLength(8);

    const l0Types = new Set(result.data.problemsByLevel[0].map((e) => e.type));
    const l1Types = new Set(result.data.problemsByLevel[1].map((e) => e.type));
    for (const type of ALL_EXERCISE_TYPES) {
      expect(l0Types.has(type)).toBe(true);
      expect(l1Types.has(type)).toBe(true);
    }

    expect(result.data.examsByLevel[0].ascensionPool.length).toBeGreaterThanOrEqual(3);
    expect(result.data.examsByLevel[0].skipPool.length).toBeGreaterThanOrEqual(4);
    expect(result.data.examsByLevel[1].ascensionPool.length).toBeGreaterThanOrEqual(3);
    expect(result.data.examsByLevel[1].skipPool.length).toBeGreaterThanOrEqual(4);
  });
});

describe('BaseExerciseSchema — positive parsing for all 8 formats', () => {
  it('accepts numeric_expression', () => {
    expect(BaseExerciseSchema.safeParse(makeBase()).success).toBe(true);
  });

  it('accepts vector_matrix_fill (single_checkpoint)', () => {
    const ex = makeBase({
      id: 'vm_01',
      type: 'vector_matrix_fill',
      payload: {
        kind: 'vector_matrix_fill',
        rows: 2,
        cols: 2,
        mode: 'single_checkpoint',
        targetCell: { row: 1, col: 0 },
        expectedGrid: [
          ['1', '2'],
          ['3', '4'],
        ],
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });

  it('accepts notebook_self_eval with and without checkpoint', () => {
    const ex = makeBase({
      id: 'nb_01',
      type: 'notebook_self_eval',
      payload: {
        kind: 'notebook_self_eval',
        selfEvalRubric: ['Paso 1 correcto', 'Signo verificado'],
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });

  it('accepts multi_step', () => {
    const ex = makeBase({
      id: 'ms_01',
      type: 'multi_step',
      payload: {
        kind: 'multi_step',
        steps: [
          {
            promptLatex: 'a = ?',
            inputKind: 'choice',
            expected: '1',
            optionsLatex: ['1', '2'],
          },
          { promptLatex: 'b = ?', inputKind: 'numeric', expected: '3' },
        ],
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });

  it('accepts find_the_error', () => {
    const ex = makeBase({
      id: 'fe_01',
      type: 'find_the_error',
      payload: {
        kind: 'find_the_error',
        linesLatex: ['x = 1', 'x = 2'],
        errorLineIndex: 1,
        reasonOptions: ['Razón A', 'Razón B'],
        correctReasonIndex: 0,
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });

  it('accepts order_steps', () => {
    const ex = makeBase({
      id: 'os_01',
      type: 'order_steps',
      payload: {
        kind: 'order_steps',
        orderedBlocksLatex: ['a=1', 'b=2'],
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });

  it('accepts visual_conceptual (svg_transform)', () => {
    const ex = makeBase({
      id: 'vc_01',
      type: 'visual_conceptual',
      payload: {
        kind: 'visual_conceptual',
        variant: 'svg_transform',
        svgConfig: {
          gridRange: 5,
          vectors: [{ x: 1, y: 2, color: '#38BDF8', label: 'v' }],
          matrix2x2: [
            [1, 0],
            [0, -1],
          ],
        },
        justificationOptionsLatex: ['Refleja en X', 'Rota 90'],
        correctOptionIndex: 0,
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });

  it('accepts code_bridge', () => {
    const ex = makeBase({
      id: 'cb_01',
      type: 'code_bridge',
      payload: {
        kind: 'code_bridge',
        language: 'python_pytorch',
        codeSnippet: 'torch.zeros(2, 3).shape',
        questionMode: 'predict_shape',
        options: ['(2, 3)', '(3, 2)'],
        expectedAnswer: '(2, 3)',
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(true);
  });
});

describe('BaseExerciseSchema & validateContentBundle — negative invariants', () => {
  it('rejects mismatched type vs payload.kind', () => {
    const ex = makeBase({ type: 'order_steps' });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(false);
  });

  it('rejects tolerance without numericValue', () => {
    const ex = makeBase({
      payload: {
        kind: 'numeric_expression',
        acceptedAnswers: ['3/5'],
        tolerance: 0.01,
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(false);
  });

  it('rejects vector_matrix_fill with wrong expectedGrid dimensions', () => {
    const ex = makeBase({
      type: 'vector_matrix_fill',
      payload: {
        kind: 'vector_matrix_fill',
        rows: 2,
        cols: 2,
        mode: 'full_grid',
        expectedGrid: [['1', '2']],
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(false);
  });

  it('rejects single_checkpoint with out-of-range targetCell', () => {
    const ex = makeBase({
      type: 'vector_matrix_fill',
      payload: {
        kind: 'vector_matrix_fill',
        rows: 2,
        cols: 2,
        mode: 'single_checkpoint',
        targetCell: { row: 2, col: 0 },
        expectedGrid: [
          ['1', '2'],
          ['3', '4'],
        ],
      },
    });
    expect(BaseExerciseSchema.safeParse(ex).success).toBe(false);
  });

  it('rejects find_the_error with out-of-range errorLineIndex or correctReasonIndex', () => {
    const badLine = makeBase({
      type: 'find_the_error',
      payload: {
        kind: 'find_the_error',
        linesLatex: ['a', 'b'],
        errorLineIndex: 2,
        reasonOptions: ['r1', 'r2'],
        correctReasonIndex: 0,
      },
    });
    const badReason = makeBase({
      type: 'find_the_error',
      payload: {
        kind: 'find_the_error',
        linesLatex: ['a', 'b'],
        errorLineIndex: 0,
        reasonOptions: ['r1', 'r2'],
        correctReasonIndex: 5,
      },
    });
    expect(BaseExerciseSchema.safeParse(badLine).success).toBe(false);
    expect(BaseExerciseSchema.safeParse(badReason).success).toBe(false);
  });

  it('rejects visual_conceptual with out-of-range correctOptionIndex or missing variant data', () => {
    const badIdx = makeBase({
      type: 'visual_conceptual',
      payload: {
        kind: 'visual_conceptual',
        variant: 'true_false_justify',
        statementChoice: true,
        justificationOptionsLatex: ['a', 'b'],
        correctOptionIndex: 2,
      },
    });
    const missingSvg = makeBase({
      type: 'visual_conceptual',
      payload: {
        kind: 'visual_conceptual',
        variant: 'svg_transform',
        justificationOptionsLatex: ['a', 'b'],
        correctOptionIndex: 0,
      },
    });
    expect(BaseExerciseSchema.safeParse(badIdx).success).toBe(false);
    expect(BaseExerciseSchema.safeParse(missingSvg).success).toBe(false);
  });

  it('rejects hintsLatex with 0 or >3 hints', () => {
    expect(BaseExerciseSchema.safeParse(makeBase({ hintsLatex: [] })).success).toBe(false);
    expect(
      BaseExerciseSchema.safeParse(makeBase({ hintsLatex: ['1', '2', '3', '4'] })).success
    ).toBe(false);
  });

  it('detects unbalanced LaTeX braces', () => {
    expect(checkLatexBracesBalanced('\\frac{1}{2}')).toBe(true);
    expect(checkLatexBracesBalanced('\\{1, 2\\}')).toBe(true);
    expect(checkLatexBracesBalanced('\\frac{1}{2')).toBe(false);
    expect(checkLatexBracesBalanced('a + b}')).toBe(false);
    expect(
      BaseExerciseSchema.safeParse(makeBase({ statementLatex: '\\frac{1}{2' })).success
    ).toBe(false);
  });

  it('rejects orphan subtopicId, duplicate IDs, and incomplete skipPool coverage', () => {
    const valid = loadAndValidateContentDir(CONTENT_ROOT);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const l0 = valid.data.problemsByLevel[0];
    const ex0 = valid.data.examsByLevel[0];

    const orphanResult = validateContentBundle({
      manifest: valid.data.manifest,
      curriculum: valid.data.curriculum,
      problemsByLevel: {
        0: [{ ...l0[0], subtopicId: 'nonexistent_subtopic' }, ...l0.slice(1)],
      },
      examsByLevel: { 0: ex0 },
      notesByLevel: { 0: valid.data.notesByLevel[0] },
    });
    expect(orphanResult.ok).toBe(false);

    const dupResult = validateContentBundle({
      manifest: valid.data.manifest,
      curriculum: valid.data.curriculum,
      problemsByLevel: {
        0: [l0[0], { ...l0[1], id: l0[0].id }, ...l0.slice(2)],
      },
      examsByLevel: { 0: ex0 },
      notesByLevel: { 0: valid.data.notesByLevel[0] },
    });
    expect(dupResult.ok).toBe(false);

    const badSkipResult = validateContentBundle({
      manifest: valid.data.manifest,
      curriculum: valid.data.curriculum,
      problemsByLevel: { 0: l0 },
      examsByLevel: {
        0: {
          ...ex0,
          skipPool: ex0.skipPool.map((item) => ({
            ...item,
            subtopicId: 'signos_jerarquia',
          })),
        },
      },
      notesByLevel: { 0: valid.data.notesByLevel[0] },
    });
    expect(badSkipResult.ok).toBe(false);
  });
});
