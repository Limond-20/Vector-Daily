import { z } from 'zod';

/**
 * Helper to verify that unescaped curly braces `{` and `}` are balanced in a LaTeX string.
 */
export function checkLatexBracesBalanced(latex: string): boolean {
  let depth = 0;
  for (let i = 0; i < latex.length; i += 1) {
    const ch = latex[i];
    if (ch === '\\') {
      // Skip escaped character (e.g. \{ or \})
      i += 1;
      continue;
    }
    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

const NonEmptyString = z.string().trim().min(1, 'No puede estar vacío');

const BalancedLatexString = NonEmptyString.refine(
  (val) => checkLatexBracesBalanced(val),
  { message: 'Llaves LaTeX { } desbalanceadas' }
);

export const DifficultySchema = z.enum(['agile', 'notebook', 'deep']);
export type Difficulty = z.infer<typeof DifficultySchema>;

export const ExerciseTypeSchema = z.enum([
  'numeric_expression',
  'vector_matrix_fill',
  'notebook_self_eval',
  'multi_step',
  'find_the_error',
  'order_steps',
  'visual_conceptual',
  'code_bridge',
]);
export type ExerciseType = z.infer<typeof ExerciseTypeSchema>;

// 1. Numérico / Fracción / Expresión exacta
export const NumericExpressionPayloadSchema = z
  .object({
    kind: z.literal('numeric_expression'),
    acceptedAnswers: z.array(NonEmptyString).min(1),
    numericValue: z.number().finite().optional(),
    tolerance: z.number().positive().finite().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.tolerance !== undefined && val.numericValue === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: 'Si se define tolerance, también debe definirse numericValue',
        path: ['numericValue'],
      });
    }
  });

// 2. Vectores y Matrices
export const VectorMatrixFillPayloadSchema = z
  .object({
    kind: z.literal('vector_matrix_fill'),
    rows: z.number().int().min(1),
    cols: z.number().int().min(1),
    mode: z.enum(['full_grid', 'single_checkpoint']),
    targetCell: z
      .object({
        row: z.number().int().min(0),
        col: z.number().int().min(0),
      })
      .optional(),
    expectedGrid: z.array(z.array(NonEmptyString).min(1)).min(1),
  })
  .superRefine((val, ctx) => {
    if (val.expectedGrid.length !== val.rows) {
      ctx.addIssue({
        code: 'custom',
        message: `expectedGrid debe tener exactamente ${val.rows} filas (recibido ${val.expectedGrid.length})`,
        path: ['expectedGrid'],
      });
    }
    val.expectedGrid.forEach((row, idx) => {
      if (row.length !== val.cols) {
        ctx.addIssue({
          code: 'custom',
          message: `La fila ${idx} de expectedGrid debe tener exactamente ${val.cols} columnas (recibido ${row.length})`,
          path: ['expectedGrid', idx],
        });
      }
    });
    if (val.mode === 'single_checkpoint') {
      if (!val.targetCell) {
        ctx.addIssue({
          code: 'custom',
          message: 'targetCell es obligatorio cuando mode es single_checkpoint',
          path: ['targetCell'],
        });
      } else {
        if (val.targetCell.row >= val.rows) {
          ctx.addIssue({
            code: 'custom',
            message: `targetCell.row (${val.targetCell.row}) fuera de rango [0..${val.rows - 1}]`,
            path: ['targetCell', 'row'],
          });
        }
        if (val.targetCell.col >= val.cols) {
          ctx.addIssue({
            code: 'custom',
            message: `targetCell.col (${val.targetCell.col}) fuera de rango [0..${val.cols - 1}]`,
            path: ['targetCell', 'col'],
          });
        }
      }
    }
  });

// 3. Cuaderno + Autoevaluación Honesta (Anki)
export const NotebookSelfEvalPayloadSchema = z
  .object({
    kind: z.literal('notebook_self_eval'),
    checkpointPromptLatex: BalancedLatexString.optional(),
    checkpointAnswer: NonEmptyString.optional(),
    selfEvalRubric: z.array(NonEmptyString).min(1),
  })
  .superRefine((val, ctx) => {
    const hasPrompt = val.checkpointPromptLatex !== undefined;
    const hasAnswer = val.checkpointAnswer !== undefined;
    if (hasPrompt !== hasAnswer) {
      ctx.addIssue({
        code: 'custom',
        message: 'checkpointPromptLatex y checkpointAnswer deben definirse juntos',
        path: [hasPrompt ? 'checkpointAnswer' : 'checkpointPromptLatex'],
      });
    }
  });

// 4. Multi-Paso Encadenado
export const MultiStepItemSchema = z
  .object({
    promptLatex: BalancedLatexString,
    inputKind: z.enum(['numeric', 'choice', 'vector']),
    expected: z.union([NonEmptyString, z.array(NonEmptyString).min(1)]),
    optionsLatex: z.array(BalancedLatexString).optional(),
    hintLatex: BalancedLatexString.optional(),
  })
  .superRefine((step, ctx) => {
    if (step.inputKind === 'choice') {
      if (!step.optionsLatex || step.optionsLatex.length < 2) {
        ctx.addIssue({
          code: 'custom',
          message: 'Los pasos de tipo choice requieren al menos 2 optionsLatex',
          path: ['optionsLatex'],
        });
      }
    }
  });

export const MultiStepPayloadSchema = z.object({
  kind: z.literal('multi_step'),
  steps: z.array(MultiStepItemSchema).min(2),
});

// 5. Cazador de Errores
export const FindTheErrorPayloadSchema = z
  .object({
    kind: z.literal('find_the_error'),
    linesLatex: z.array(BalancedLatexString).min(2),
    errorLineIndex: z.number().int().min(0),
    reasonOptions: z.array(NonEmptyString).min(2),
    correctReasonIndex: z.number().int().min(0),
  })
  .superRefine((val, ctx) => {
    if (val.errorLineIndex >= val.linesLatex.length) {
      ctx.addIssue({
        code: 'custom',
        message: `errorLineIndex (${val.errorLineIndex}) fuera de rango [0..${val.linesLatex.length - 1}]`,
        path: ['errorLineIndex'],
      });
    }
    if (val.correctReasonIndex >= val.reasonOptions.length) {
      ctx.addIssue({
        code: 'custom',
        message: `correctReasonIndex (${val.correctReasonIndex}) fuera de rango [0..${val.reasonOptions.length - 1}]`,
        path: ['correctReasonIndex'],
      });
    }
  });

// 6. Reconstrucción de Pasos
export const OrderStepsPayloadSchema = z.object({
  kind: z.literal('order_steps'),
  orderedBlocksLatex: z.array(BalancedLatexString).min(2),
});

// 7. Intuición Geométrica y Conceptual
export const VisualConceptualPayloadSchema = z
  .object({
    kind: z.literal('visual_conceptual'),
    variant: z.enum(['svg_transform', 'true_false_justify']),
    svgConfig: z
      .object({
        gridRange: z.number().positive().finite(),
        vectors: z
          .array(
            z.object({
              x: z.number().finite(),
              y: z.number().finite(),
              color: NonEmptyString,
              label: NonEmptyString,
            })
          )
          .optional(),
        matrix2x2: z
          .tuple([
            z.tuple([z.number().finite(), z.number().finite()]),
            z.tuple([z.number().finite(), z.number().finite()]),
          ])
          .optional(),
      })
      .optional(),
    statementChoice: z.boolean().optional(),
    justificationOptionsLatex: z.array(BalancedLatexString).min(2),
    correctOptionIndex: z.number().int().min(0),
  })
  .superRefine((val, ctx) => {
    if (val.variant === 'svg_transform' && !val.svgConfig) {
      ctx.addIssue({
        code: 'custom',
        message: 'svgConfig es obligatorio cuando variant es svg_transform',
        path: ['svgConfig'],
      });
    }
    if (val.variant === 'true_false_justify' && typeof val.statementChoice !== 'boolean') {
      ctx.addIssue({
        code: 'custom',
        message: 'statementChoice (boolean) es obligatorio cuando variant es true_false_justify',
        path: ['statementChoice'],
      });
    }
    if (val.correctOptionIndex >= val.justificationOptionsLatex.length) {
      ctx.addIssue({
        code: 'custom',
        message: `correctOptionIndex (${val.correctOptionIndex}) fuera de rango [0..${val.justificationOptionsLatex.length - 1}]`,
        path: ['correctOptionIndex'],
      });
    }
  });

// 8. Puente Álgebra <-> Código IA
export const CodeBridgePayloadSchema = z.object({
  kind: z.literal('code_bridge'),
  language: z.enum(['python_numpy', 'python_pytorch']),
  codeSnippet: z.string().min(1).optional(),
  questionMode: z.enum(['predict_shape', 'match_code', 'fill_blank']),
  options: z.array(NonEmptyString).min(2).optional(),
  expectedAnswer: NonEmptyString,
});

export const ExercisePayloadSchema = z.discriminatedUnion('kind', [
  NumericExpressionPayloadSchema,
  VectorMatrixFillPayloadSchema,
  NotebookSelfEvalPayloadSchema,
  MultiStepPayloadSchema,
  FindTheErrorPayloadSchema,
  OrderStepsPayloadSchema,
  VisualConceptualPayloadSchema,
  CodeBridgePayloadSchema,
]);
export type ExercisePayload = z.infer<typeof ExercisePayloadSchema>;

export const BaseExerciseSchema = z
  .object({
    id: NonEmptyString.regex(/^[a-z0-9_-]+$/, 'id debe usar solo minúsculas, números, _ o -'),
    level: z.number().int().min(0).max(7),
    subtopicId: NonEmptyString.regex(/^[a-z0-9_]+$/, 'subtopicId debe usar snake_case'),
    difficulty: DifficultySchema,
    type: ExerciseTypeSchema,
    title: NonEmptyString,
    statementLatex: BalancedLatexString,
    aiContext: NonEmptyString,
    hintsLatex: z.array(BalancedLatexString).min(1).max(3),
    solutionStepsLatex: z.array(BalancedLatexString).min(1),
    estimatedMinutes: z.number().positive().finite(),
    payload: ExercisePayloadSchema,
  })
  .superRefine((val, ctx) => {
    if (val.type !== val.payload.kind) {
      ctx.addIssue({
        code: 'custom',
        message: `type (${val.type}) no coincide con payload.kind (${val.payload.kind})`,
        path: ['payload', 'kind'],
      });
    }
  });
export type BaseExercise = z.infer<typeof BaseExerciseSchema>;

export const ExerciseListSchema = z.array(BaseExerciseSchema);

export const SubtopicSchema = z.object({
  id: NonEmptyString.regex(/^[a-z0-9_]+$/),
  title: NonEmptyString,
  description: NonEmptyString,
});
export type Subtopic = z.infer<typeof SubtopicSchema>;

export const CurriculumLevelSchema = z.object({
  level: z.number().int().min(0).max(7),
  id: NonEmptyString,
  title: NonEmptyString,
  description: NonEmptyString,
  aiRelevance: NonEmptyString,
  targetMasteryPoints: z.number().int().positive().default(100),
  subtopics: z.array(SubtopicSchema).min(3).max(5),
});
export type CurriculumLevel = z.infer<typeof CurriculumLevelSchema>;

export const CurriculumSchema = z
  .object({
    version: NonEmptyString,
    levels: z.array(CurriculumLevelSchema).length(8),
  })
  .superRefine((val, ctx) => {
    const seenSubtopics = new Set<string>();
    val.levels.forEach((lvl, idx) => {
      if (lvl.level !== idx) {
        ctx.addIssue({
          code: 'custom',
          message: `Se esperaba level=${idx} en la posición ${idx}, recibido ${lvl.level}`,
          path: ['levels', idx, 'level'],
        });
      }
      lvl.subtopics.forEach((st, stIdx) => {
        if (seenSubtopics.has(st.id)) {
          ctx.addIssue({
            code: 'custom',
            message: `subtopicId duplicado: ${st.id}`,
            path: ['levels', idx, 'subtopics', stIdx, 'id'],
          });
        }
        seenSubtopics.add(st.id);
      });
    });
  });
export type Curriculum = z.infer<typeof CurriculumSchema>;

export const ExamFileSchema = z.object({
  level: z.number().int().min(0).max(7),
  ascensionPool: z.array(BaseExerciseSchema).min(3),
  skipPool: z.array(BaseExerciseSchema).min(4),
});
export type ExamFile = z.infer<typeof ExamFileSchema>;

export const ManifestLevelEntrySchema = z.object({
  level: z.number().int().min(0).max(7),
  problemsPath: NonEmptyString.optional(),
  examPath: NonEmptyString.optional(),
  notesPath: NonEmptyString.optional(),
});

export const ManifestSchema = z
  .object({
    version: NonEmptyString,
    updatedAt: NonEmptyString,
    curriculumPath: NonEmptyString,
    levels: z.array(ManifestLevelEntrySchema).min(1),
  })
  .superRefine((val, ctx) => {
    const seenLevels = new Set<number>();
    val.levels.forEach((entry, idx) => {
      if (seenLevels.has(entry.level)) {
        ctx.addIssue({
          code: 'custom',
          message: `Nivel duplicado en manifest: ${entry.level}`,
          path: ['levels', idx, 'level'],
        });
      }
      seenLevels.add(entry.level);
    });
  });
export type Manifest = z.infer<typeof ManifestSchema>;

export interface ContentBundleInput {
  manifest: unknown;
  curriculum: unknown;
  problemsByLevel: Record<number, unknown>;
  examsByLevel: Record<number, unknown>;
  notesByLevel: Record<number, string>;
}

export interface ValidatedContentBundle {
  manifest: Manifest;
  curriculum: Curriculum;
  problemsByLevel: Record<number, BaseExercise[]>;
  examsByLevel: Record<number, ExamFile>;
  notesByLevel: Record<number, string>;
}

export interface ContentValidationError {
  scope: string;
  message: string;
}

export type ContentValidationResult =
  | { ok: true; data: ValidatedContentBundle }
  | { ok: false; errors: ContentValidationError[] };

/**
 * Validates the complete content bundle including cross-file referential integrity:
 * - Unique exercise IDs across all problem files and exams
 * - Exercise.level matches its containing level
 * - Exercise.subtopicId exists in curriculum.json for that level
 * - Every exam.skipPool covers all subtopics of that level
 * - Every notes file is non-empty when declared
 */
export function validateContentBundle(input: ContentBundleInput): ContentValidationResult {
  const errors: ContentValidationError[] = [];

  const manifestRes = ManifestSchema.safeParse(input.manifest);
  if (!manifestRes.success) {
    for (const issue of manifestRes.error.issues) {
      errors.push({
        scope: `manifest.json:${issue.path.join('.')}`,
        message: issue.message,
      });
    }
  }

  const curriculumRes = CurriculumSchema.safeParse(input.curriculum);
  if (!curriculumRes.success) {
    for (const issue of curriculumRes.error.issues) {
      errors.push({
        scope: `curriculum.json:${issue.path.join('.')}`,
        message: issue.message,
      });
    }
  }

  if (!manifestRes.success || !curriculumRes.success) {
    return { ok: false, errors };
  }

  const manifest = manifestRes.data;
  const curriculum = curriculumRes.data;
  const subtopicsByLevel = new Map<number, Set<string>>();
  for (const lvl of curriculum.levels) {
    subtopicsByLevel.set(lvl.level, new Set(lvl.subtopics.map((s) => s.id)));
  }

  const seenIds = new Map<string, string>();
  const registerId = (id: string, source: string) => {
    const prev = seenIds.get(id);
    if (prev) {
      errors.push({
        scope: source,
        message: `id de ejercicio duplicado "${id}" (ya definido en ${prev})`,
      });
    } else {
      seenIds.set(id, source);
    }
  };

  const problemsByLevel: Record<number, BaseExercise[]> = {};
  for (const [levelKey, rawProblems] of Object.entries(input.problemsByLevel)) {
    const levelNum = Number(levelKey);
    const scope = `problems/level_${String(levelNum).padStart(2, '0')}.json`;
    const parsed = ExerciseListSchema.safeParse(rawProblems);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          scope: `${scope}:${issue.path.join('.')}`,
          message: issue.message,
        });
      }
      continue;
    }

    const allowedSubtopics = subtopicsByLevel.get(levelNum) ?? new Set<string>();
    parsed.data.forEach((ex, idx) => {
      registerId(ex.id, `${scope}[${idx}]`);
      if (ex.level !== levelNum) {
        errors.push({
          scope: `${scope}[${idx}].level`,
          message: `El ejercicio "${ex.id}" declara level=${ex.level} pero está en el nivel ${levelNum}`,
        });
      }
      if (!allowedSubtopics.has(ex.subtopicId)) {
        errors.push({
          scope: `${scope}[${idx}].subtopicId`,
          message: `El subtopicId "${ex.subtopicId}" no existe en curriculum.json para el nivel ${levelNum}`,
        });
      }
    });

    problemsByLevel[levelNum] = parsed.data;
  }

  const examsByLevel: Record<number, ExamFile> = {};
  for (const [levelKey, rawExam] of Object.entries(input.examsByLevel)) {
    const levelNum = Number(levelKey);
    const scope = `exams/exam_${String(levelNum).padStart(2, '0')}.json`;
    const parsed = ExamFileSchema.safeParse(rawExam);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          scope: `${scope}:${issue.path.join('.')}`,
          message: issue.message,
        });
      }
      continue;
    }

    if (parsed.data.level !== levelNum) {
      errors.push({
        scope: `${scope}.level`,
        message: `El examen declara level=${parsed.data.level} pero está en ${scope}`,
      });
    }

    const allowedSubtopics = subtopicsByLevel.get(levelNum) ?? new Set<string>();
    const checkExamPool = (pool: BaseExercise[], poolName: 'ascensionPool' | 'skipPool') => {
      pool.forEach((ex, idx) => {
        registerId(ex.id, `${scope}.${poolName}[${idx}]`);
        if (ex.level !== levelNum) {
          errors.push({
            scope: `${scope}.${poolName}[${idx}].level`,
            message: `El ejercicio "${ex.id}" declara level=${ex.level} pero está en el examen del nivel ${levelNum}`,
          });
        }
        if (!allowedSubtopics.has(ex.subtopicId)) {
          errors.push({
            scope: `${scope}.${poolName}[${idx}].subtopicId`,
            message: `El subtopicId "${ex.subtopicId}" no existe en curriculum.json para el nivel ${levelNum}`,
          });
        }
      });
    };

    checkExamPool(parsed.data.ascensionPool, 'ascensionPool');
    checkExamPool(parsed.data.skipPool, 'skipPool');

    const skipCovered = new Set(parsed.data.skipPool.map((ex) => ex.subtopicId));
    for (const requiredSubtopic of allowedSubtopics) {
      if (!skipCovered.has(requiredSubtopic)) {
        errors.push({
          scope: `${scope}.skipPool`,
          message: `skipPool debe cubrir el sub-tema obligatorio "${requiredSubtopic}" del nivel ${levelNum}`,
        });
      }
    }

    examsByLevel[levelNum] = parsed.data;
  }

  const notesByLevel: Record<number, string> = {};
  for (const [levelKey, markdown] of Object.entries(input.notesByLevel)) {
    const levelNum = Number(levelKey);
    const scope = `notes/level_${String(levelNum).padStart(2, '0')}.md`;
    if (typeof markdown !== 'string' || markdown.trim().length === 0) {
      errors.push({
        scope,
        message: 'El archivo de apuntes está vacío',
      });
    } else {
      notesByLevel[levelNum] = markdown;
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      manifest,
      curriculum,
      problemsByLevel,
      examsByLevel,
      notesByLevel,
    },
  };
}
