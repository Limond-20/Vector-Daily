import { describe, expect, it } from 'vitest';
import {
  evaluateMultiStepItem,
  evaluateNotebookCheckpoint,
  evaluateNumericExpression,
  evaluateNumericString,
  evaluateVectorMatrixFill,
} from '../src/engine/answerEvaluator';

describe('answerEvaluator — safe numeric parser', () => {
  it('evaluates integers, decimals, fractions, negative powers, and sqrt safely', () => {
    expect(evaluateNumericString('-13')).toBe(-13);
    expect(evaluateNumericString('5/6')).toBeCloseTo(5 / 6, 8);
    expect(evaluateNumericString('2^3')).toBe(8);
    expect(evaluateNumericString('-3^2')).toBe(-9);
    expect(evaluateNumericString('(-3)^2')).toBe(9);
    expect(evaluateNumericString('sqrt(25)')).toBe(5);
    expect(evaluateNumericString('√(9 + 16)')).toBe(5);
    expect(evaluateNumericString('−1,5')).toBeCloseTo(-1.5, 8);
  });

  it('rejects division by zero, negative sqrt, and unknown variables', () => {
    expect(evaluateNumericString('1/0')).toBeNull();
    expect(evaluateNumericString('sqrt(-4)')).toBeNull();
    expect(evaluateNumericString('2x + 1')).toBeNull();
    expect(evaluateNumericString('alert(1)')).toBeNull();
  });
});

describe('answerEvaluator — format 1..4 evaluators', () => {
  it('validates numeric_expression with fractions, decimals, and tolerance', () => {
    const fracPayload = {
      kind: 'numeric_expression' as const,
      acceptedAnswers: ['3/5'],
      numericValue: 0.6,
      tolerance: 0.01,
    };
    expect(evaluateNumericExpression(fracPayload, '3/5').correct).toBe(true);
    expect(evaluateNumericExpression(fracPayload, '0.6').correct).toBe(true);
    expect(evaluateNumericExpression(fracPayload, '0.605').correct).toBe(true);
    expect(evaluateNumericExpression(fracPayload, '0.7').correct).toBe(false);
  });

  it('validates vector_matrix_fill in full_grid and single_checkpoint modes', () => {
    const full = {
      kind: 'vector_matrix_fill' as const,
      rows: 2,
      cols: 2,
      mode: 'full_grid' as const,
      expectedGrid: [
        ['5/6', '1/4'],
        ['2/5', '1/2'],
      ],
    };
    const okRes = evaluateVectorMatrixFill(full, [
      ['5/6', '0.25'],
      ['0.4', '1/2'],
    ]);
    expect(okRes.correct).toBe(true);

    const badRes = evaluateVectorMatrixFill(full, [
      ['5/6', '0.5'],
      ['2/5', '1/2'],
    ]);
    expect(badRes.correct).toBe(false);
    expect(badRes.cellResults[0][1]).toBe(false);

    const single = {
      kind: 'vector_matrix_fill' as const,
      rows: 2,
      cols: 2,
      mode: 'single_checkpoint' as const,
      targetCell: { row: 1, col: 0 },
      expectedGrid: [
        ['1', '2'],
        ['3', '4'],
      ],
    };
    expect(
      evaluateVectorMatrixFill(single, [
        ['', ''],
        ['3', ''],
      ]).correct
    ).toBe(true);
    expect(
      evaluateVectorMatrixFill(single, [
        ['1', '2'],
        ['9', '4'],
      ]).correct
    ).toBe(false);
  });

  it('validates notebook_self_eval checkpoint', () => {
    expect(
      evaluateNotebookCheckpoint(
        {
          kind: 'notebook_self_eval',
          selfEvalRubric: ['Paso 1'],
        },
        ''
      )
    ).toEqual({ hasCheckpoint: false, correct: true });

    expect(
      evaluateNotebookCheckpoint(
        {
          kind: 'notebook_self_eval',
          checkpointPromptLatex: 'Evalúa',
          checkpointAnswer: '1/2',
          selfEvalRubric: ['Paso 1'],
        },
        '0.5'
      )
    ).toEqual({ hasCheckpoint: true, correct: true });
  });

  it('validates multi_step items (choice, numeric, vector)', () => {
    expect(
      evaluateMultiStepItem(
        {
          promptLatex: 'Elige',
          inputKind: 'choice',
          expected: '3(w^2 - 4w + 3)',
          optionsLatex: ['3(w^2 - 4w + 3)', '3(w^2 + 4w)'],
        },
        '3(w^2-4w+3)'
      )
    ).toBe(true);

    expect(
      evaluateMultiStepItem(
        { promptLatex: 'x=?', inputKind: 'numeric', expected: '3/2' },
        '1.5'
      )
    ).toBe(true);

    expect(
      evaluateMultiStepItem(
        { promptLatex: 'v=?', inputKind: 'vector', expected: ['3', '-2'] },
        '[3, -2]'
      )
    ).toBe(true);

    expect(
      evaluateMultiStepItem(
        { promptLatex: 'v=?', inputKind: 'vector', expected: ['3', '-2'] },
        '3, 2'
      )
    ).toBe(false);
  });
});
