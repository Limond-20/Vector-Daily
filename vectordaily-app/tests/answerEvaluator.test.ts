import { describe, expect, it } from 'vitest';
import {
  createDerangedOrder,
  evaluateCodeBridge,
  evaluateFindTheError,
  evaluateMultiStepItem,
  evaluateNotebookCheckpoint,
  evaluateNumericExpression,
  evaluateNumericString,
  evaluateOrderSteps,
  evaluateVectorMatrixFill,
  evaluateVisualConceptual,
  normalizeCodeAnswer,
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

describe('answerEvaluator — format 5..8 evaluators', () => {
  it('validates find_the_error requiring both line and reason', () => {
    const payload = {
      kind: 'find_the_error' as const,
      linesLatex: ['a', 'b', 'c'],
      errorLineIndex: 1,
      reasonOptions: ['razón 0', 'razón 1'],
      correctReasonIndex: 0,
    };
    expect(evaluateFindTheError(payload, 1, 0)).toEqual({
      correct: true,
      lineCorrect: true,
      reasonCorrect: true,
    });
    expect(evaluateFindTheError(payload, 2, 0)).toEqual({
      correct: false,
      lineCorrect: false,
      reasonCorrect: true,
    });
    expect(evaluateFindTheError(payload, 1, 1)).toEqual({
      correct: false,
      lineCorrect: true,
      reasonCorrect: false,
    });
  });

  it('creates deranged permutations and validates order_steps', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const perm = createDerangedOrder(3, seed);
      expect(perm).not.toEqual([0, 1, 2]);
      expect([...perm].sort()).toEqual([0, 1, 2]);
    }
    const payload = {
      kind: 'order_steps' as const,
      orderedBlocksLatex: ['step1', 'step2', 'step3'],
    };
    expect(evaluateOrderSteps(payload, ['step1', 'step2', 'step3']).correct).toBe(true);
    expect(evaluateOrderSteps(payload, ['step2', 'step1', 'step3'])).toEqual({
      correct: false,
      stepResults: [false, false, true],
    });
  });

  it('validates visual_conceptual for svg_transform and true_false_justify', () => {
    const svgPayload = {
      kind: 'visual_conceptual' as const,
      variant: 'svg_transform' as const,
      svgConfig: { gridRange: 4 },
      justificationOptionsLatex: ['opt0', 'opt1'],
      correctOptionIndex: 1,
    };
    expect(evaluateVisualConceptual(svgPayload, { selectedOptionIndex: 1 }).correct).toBe(true);
    expect(evaluateVisualConceptual(svgPayload, { selectedOptionIndex: 0 }).correct).toBe(false);

    const tfPayload = {
      kind: 'visual_conceptual' as const,
      variant: 'true_false_justify' as const,
      statementChoice: false,
      justificationOptionsLatex: ['opt0', 'opt1'],
      correctOptionIndex: 0,
    };
    expect(
      evaluateVisualConceptual(tfPayload, {
        selectedTruthValue: false,
        selectedOptionIndex: 0,
      }).correct
    ).toBe(true);
    expect(
      evaluateVisualConceptual(tfPayload, {
        selectedTruthValue: true,
        selectedOptionIndex: 0,
      })
    ).toEqual({ correct: false, choiceCorrect: false, optionCorrect: true });
  });

  it('validates code_bridge with shape whitespace normalization', () => {
    expect(normalizeCodeAnswer('( 2,  3 )')).toBe('(2,3)');
    const shapePayload = {
      kind: 'code_bridge' as const,
      language: 'python_numpy' as const,
      questionMode: 'predict_shape' as const,
      expectedAnswer: '(2, 3)',
    };
    expect(evaluateCodeBridge(shapePayload, '(2,3)').correct).toBe(true);
    expect(evaluateCodeBridge(shapePayload, '(3, 2)').correct).toBe(false);

    const numPayload = {
      kind: 'code_bridge' as const,
      language: 'python_numpy' as const,
      questionMode: 'fill_blank' as const,
      expectedAnswer: '2.2',
    };
    expect(evaluateCodeBridge(numPayload, '2.20').correct).toBe(true);
  });
});
