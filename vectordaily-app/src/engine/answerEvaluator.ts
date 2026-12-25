import type { BaseExercise, ExercisePayload } from '../types/content';

export type NumericExpressionPayload = Extract<ExercisePayload, { kind: 'numeric_expression' }>;
export type VectorMatrixFillPayload = Extract<ExercisePayload, { kind: 'vector_matrix_fill' }>;
export type NotebookSelfEvalPayload = Extract<ExercisePayload, { kind: 'notebook_self_eval' }>;
export type MultiStepPayload = Extract<ExercisePayload, { kind: 'multi_step' }>;
export type MultiStepItem = MultiStepPayload['steps'][number];
export type FindTheErrorPayload = Extract<ExercisePayload, { kind: 'find_the_error' }>;
export type OrderStepsPayload = Extract<ExercisePayload, { kind: 'order_steps' }>;
export type VisualConceptualPayload = Extract<ExercisePayload, { kind: 'visual_conceptual' }>;
export type CodeBridgePayload = Extract<ExercisePayload, { kind: 'code_bridge' }>;

const DEFAULT_EPSILON = 1e-6;

/**
 * Normalizes a mathematical input string for comparison and safe parsing.
 */
export function normalizeMathString(raw: string): string {
  return raw
    .trim()
    .replace(/^\$+|\$+$/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([0-9]+(?:\.[0-9]+)?)/g, 'sqrt($1)')
    .replace(/π/g, 'pi')
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
    .replace(/\\pi/g, 'pi')
    .replace(/\\cdot/g, '*')
    .replace(/\\times/g, '*')
    .replace(/\\div/g, '/')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
}

function normalizeExactText(raw: string): string {
  return raw
    .trim()
    .replace(/^\$+|\$+$/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '')
    .toLowerCase();
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeNumeric(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/[0-9.]/.test(ch)) {
      let start = i;
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dots += 1;
        i += 1;
      }
      if (dots > 1) return null;
      const numStr = expr.slice(start, i);
      if (numStr === '.') return null;
      const value = Number(numStr);
      if (!Number.isFinite(value)) return null;
      tokens.push({ type: 'num', value });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      const start = i;
      while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
        i += 1;
      }
      const ident = expr.slice(start, i).toLowerCase();
      if (ident !== 'sqrt' && ident !== 'pi' && ident !== 'e') {
        return null;
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }

    return null;
  }

  return tokens;
}

/**
 * Safe recursive-descent numeric expression evaluator (no eval / Function).
 * Supports +, -, *, /, ^ (right-associative), parentheses, sqrt(...), pi, and e.
 * Returns null if invalid, contains unknown variables, divides by zero, or yields NaN/Infinity.
 */
export function evaluateNumericString(raw: string): number | null {
  const normalized = normalizeMathString(raw);
  if (!normalized) return null;

  const tokens = tokenizeNumeric(normalized);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        if (right === null) return null;
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return Number.isFinite(left) ? left : null;
  }

  function parseTerm(): number | null {
    let left = parseUnary();
    if (left === null) return null;
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parseUnary();
        if (right === null) return null;
        if (tok.value === '/') {
          if (Math.abs(right) < 1e-15) return null;
          left /= right;
        } else {
          left *= right;
        }
      } else {
        break;
      }
    }
    return Number.isFinite(left) ? left : null;
  }

  function parseUnary(): number | null {
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '+') {
      consume();
      return parseUnary();
    }
    if (tok?.type === 'op' && tok.value === '-') {
      consume();
      const val = parseUnary();
      return val === null ? null : -val;
    }
    return parsePower();
  }

  function parsePower(): number | null {
    const base = parsePrimary();
    if (base === null) return null;
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '^') {
      consume();
      const exp = parseUnary();
      if (exp === null) return null;
      const result = Math.pow(base, exp);
      return Number.isFinite(result) ? result : null;
    }
    return base;
  }

  function parsePrimary(): number | null {
    const tok = peek();
    if (!tok) return null;

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'ident') {
      consume();
      if (tok.value === 'pi') return Math.PI;
      if (tok.value === 'e') return Math.E;
      if (tok.value === 'sqrt') {
        const next = peek();
        if (next?.type !== 'lparen') return null;
        consume();
        const inner = parseExpression();
        if (inner === null || inner < 0) return null;
        const close = consume();
        if (close?.type !== 'rparen') return null;
        const res = Math.sqrt(inner);
        return Number.isFinite(res) ? res : null;
      }
      return null;
    }

    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpression();
      if (inner === null) return null;
      const close = consume();
      if (close?.type !== 'rparen') return null;
      return inner;
    }

    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export function matchesExpectedScalar(
  userInput: string,
  acceptedAnswers: string[],
  options?: { numericValue?: number; tolerance?: number }
): boolean {
  const trimmed = userInput.trim();
  if (!trimmed) return false;

  const userExact = normalizeExactText(trimmed);
  for (const ans of acceptedAnswers) {
    if (userExact === normalizeExactText(ans)) {
      return true;
    }
  }

  const userVal = evaluateNumericString(trimmed);
  if (userVal === null) return false;

  if (options?.numericValue !== undefined) {
    const tol = options.tolerance ?? DEFAULT_EPSILON;
    return Math.abs(userVal - options.numericValue) <= tol;
  }

  for (const ans of acceptedAnswers) {
    const ansVal = evaluateNumericString(ans);
    if (ansVal !== null && Math.abs(userVal - ansVal) <= DEFAULT_EPSILON) {
      return true;
    }
  }

  return false;
}

export function evaluateNumericExpression(
  payload: NumericExpressionPayload,
  userInput: string
): { correct: boolean; normalizedInput: string } {
  const normalizedInput = normalizeMathString(userInput);
  const correct = matchesExpectedScalar(userInput, payload.acceptedAnswers, {
    numericValue: payload.numericValue,
    tolerance: payload.tolerance,
  });
  return { correct, normalizedInput };
}

export function evaluateVectorMatrixFill(
  payload: VectorMatrixFillPayload,
  userGrid: string[][]
): { correct: boolean; cellResults: boolean[][] } {
  const cellResults: boolean[][] = Array.from({ length: payload.rows }, (_, r) =>
    Array.from({ length: payload.cols }, (__, c) => {
      if (payload.mode === 'single_checkpoint' && payload.targetCell) {
        if (r !== payload.targetCell.row || c !== payload.targetCell.col) {
          return true;
        }
      }
      const userCell = userGrid[r]?.[c] ?? '';
      const expectedCell = payload.expectedGrid[r]?.[c] ?? '';
      return matchesExpectedScalar(userCell, [expectedCell]);
    })
  );

  const correct = cellResults.every((row) => row.every(Boolean));
  return { correct, cellResults };
}

export function evaluateNotebookCheckpoint(
  payload: NotebookSelfEvalPayload,
  userInput: string
): { hasCheckpoint: boolean; correct: boolean } {
  if (!payload.checkpointAnswer) {
    return { hasCheckpoint: false, correct: true };
  }
  return {
    hasCheckpoint: true,
    correct: matchesExpectedScalar(userInput, [payload.checkpointAnswer]),
  };
}

function splitVectorComponents(raw: string): string[] {
  return raw
    .trim()
    .replace(/^[[(\s]+|[\])\s]+$/g, '')
    .split(/[,;\s]+/)
    .filter((part) => part.length > 0);
}

export function evaluateMultiStepItem(step: MultiStepItem, userInput: string | string[]): boolean {
  const expectedList = Array.isArray(step.expected) ? step.expected : [step.expected];

  if (step.inputKind === 'choice') {
    const val = Array.isArray(userInput) ? userInput.join(',') : userInput;
    const normalizedVal = normalizeExactText(val);
    return expectedList.some((ans) => normalizeExactText(ans) === normalizedVal);
  }

  if (step.inputKind === 'numeric') {
    const val = Array.isArray(userInput) ? userInput[0] ?? '' : userInput;
    return matchesExpectedScalar(val, expectedList);
  }

  // inputKind === 'vector'
  const userParts = Array.isArray(userInput) ? userInput : splitVectorComponents(userInput);
  const expectedParts =
    expectedList.length === 1 && /[,;\s]/.test(expectedList[0])
      ? splitVectorComponents(expectedList[0])
      : expectedList;

  if (userParts.length !== expectedParts.length) return false;
  return expectedParts.every((exp, idx) => matchesExpectedScalar(userParts[idx] ?? '', [exp]));
}

export function isPhase2InteractiveExercise(exercise: BaseExercise): boolean {
  return (
    exercise.type === 'numeric_expression' ||
    exercise.type === 'vector_matrix_fill' ||
    exercise.type === 'notebook_self_eval' ||
    exercise.type === 'multi_step'
  );
}

export function isInteractiveExerciseSupported(_exercise: BaseExercise): boolean {
  return true;
}

// --- Format 5: Find the Error ---
export function evaluateFindTheError(
  payload: FindTheErrorPayload,
  selectedLineIndex: number,
  selectedReasonIndex: number
): { correct: boolean; lineCorrect: boolean; reasonCorrect: boolean } {
  const lineCorrect = selectedLineIndex === payload.errorLineIndex;
  const reasonCorrect = selectedReasonIndex === payload.correctReasonIndex;
  return {
    correct: lineCorrect && reasonCorrect,
    lineCorrect,
    reasonCorrect,
  };
}

// --- Format 6: Order Steps ---
function createSimpleRng(seed?: number): () => number {
  if (seed === undefined) return () => Math.random();
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a shuffled index order of [0..length-1] guaranteed NOT to equal the identity
 * permutation when length >= 2.
 */
export function createDerangedOrder(length: number, seed?: number): number[] {
  const arr = Array.from({ length }, (_, idx) => idx);
  if (length < 2) return arr;

  const rng = createSimpleRng(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }

  const isIdentity = arr.every((val, idx) => val === idx);
  if (isIdentity) {
    const tmp = arr[0]!;
    arr[0] = arr[1]!;
    arr[1] = tmp;
  }
  return arr;
}

export function evaluateOrderSteps(
  payload: OrderStepsPayload,
  candidateBlocksLatex: string[]
): { correct: boolean; stepResults: boolean[] } {
  const stepResults = payload.orderedBlocksLatex.map(
    (expected, idx) => (candidateBlocksLatex[idx] ?? '').trim() === expected.trim()
  );
  const correct =
    candidateBlocksLatex.length === payload.orderedBlocksLatex.length &&
    stepResults.every(Boolean);
  return { correct, stepResults };
}

// --- Format 7: Visual Conceptual ---
export function evaluateVisualConceptual(
  payload: VisualConceptualPayload,
  input: { selectedOptionIndex: number; selectedTruthValue?: boolean }
): { correct: boolean; choiceCorrect: boolean; optionCorrect: boolean } {
  const optionCorrect = input.selectedOptionIndex === payload.correctOptionIndex;
  const choiceCorrect =
    payload.variant === 'true_false_justify'
      ? input.selectedTruthValue === payload.statementChoice
      : true;
  return {
    correct: choiceCorrect && optionCorrect,
    choiceCorrect,
    optionCorrect,
  };
}

// --- Format 8: Code Bridge ---
export function normalizeCodeAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/"/g, "'")
    .replace(/\s*([()[\],=:])\s*/g, '$1')
    .replace(/\s+/g, ' ');
}

export function evaluateCodeBridge(
  payload: CodeBridgePayload,
  userAnswer: string
): { correct: boolean; normalizedInput: string } {
  const normalizedInput = normalizeCodeAnswer(userAnswer);
  if (!normalizedInput) {
    return { correct: false, normalizedInput };
  }
  const expectedNormalized = normalizeCodeAnswer(payload.expectedAnswer);
  if (normalizedInput === expectedNormalized) {
    return { correct: true, normalizedInput };
  }
  return {
    correct: matchesExpectedScalar(userAnswer, [payload.expectedAnswer]),
    normalizedInput,
  };
}
