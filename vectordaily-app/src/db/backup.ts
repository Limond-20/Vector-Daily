import { z } from 'zod';

export const BackupUserStateSchema = z.object({
  currentLevel: z.number().int().min(0).max(7),
  xp: z.number().int().min(0),
  streak: z.number().int().min(0),
  bestStreak: z.number().int().min(0),
  freezes: z.number().int().min(0),
  lastDailyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  dailyReminderTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  contentVersion: z.string().min(1),
});

export const BackupLevelMasterySchema = z.object({
  levelId: z.number().int().min(0).max(7),
  masteryPoints: z.number().int().min(0),
  status: z.enum(['locked', 'in_progress', 'completed', 'skipped']),
  examAttempts: z.number().int().min(0),
  ascensionRemediationNeeded: z.boolean(),
  skipCooldownUntil: z.string().nullable(),
  skipPracticeSinceFail: z.number().int().min(0),
});

export const BackupSubtopicProgressSchema = z.object({
  levelId: z.number().int().min(0).max(7),
  subtopicId: z.string().min(1),
  agileSolved: z.number().int().min(0),
  notebookSolved: z.number().int().min(0),
  deepSolved: z.number().int().min(0),
  lastPracticedAt: z.string().nullable(),
});

export const BackupErrorVaultSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  levelId: z.number().int().min(0).max(7),
  subtopicId: z.string().min(1),
  source: z.enum(['github', 'parametric']),
  nextReviewAt: z.string().min(1),
  timesFailed: z.number().int().min(1),
  resolved: z.boolean(),
});

export const BackupActivityLogSchema = z.object({
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dailyCompleted: z.boolean(),
  problemsSolved: z.number().int().min(0),
  xpEarned: z.number().int().min(0),
  freezeUsed: z.boolean(),
});

export const BackupPayloadSchema = z.object({
  format: z.literal('vectordaily-backup-v1'),
  exportedAt: z.string().min(1),
  userState: BackupUserStateSchema,
  levelMastery: z.array(BackupLevelMasterySchema),
  subtopicProgress: z.array(BackupSubtopicProgressSchema),
  errorVault: z.array(BackupErrorVaultSchema),
  activityLog: z.array(BackupActivityLogSchema),
});

export type BackupPayload = z.infer<typeof BackupPayloadSchema>;

export function serializeBackup(payload: BackupPayload): string {
  const validated = BackupPayloadSchema.parse(payload);
  return JSON.stringify(validated, null, 2);
}

export function parseBackupJson(
  jsonText: string
): { ok: true; data: BackupPayload } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'El texto no es un JSON válido.' };
  }

  const parsed = BackupPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: `Respaldo inválido (${first?.path.join('.') || 'raíz'}): ${first?.message ?? 'estructura incorrecta'}`,
    };
  }

  return { ok: true, data: parsed.data };
}
