import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useVectorDB } from '../src/db/DatabaseProvider';
import {
  getCachedExerciseById,
  getCachedExercisesForLevel,
  getRoadmapData,
  recordCompletedAttempt,
  type RecordAttemptResult,
} from '../src/db/client';
import type { Difficulty } from '../src/types/content';
import type { SelfEvalOutcome } from '../src/progression/progressionEngine';
import {
  buildDailyChallengeExercise,
  pickNextPracticeExercise,
  type SessionExerciseSelection,
} from '../src/engine/sessionEngine';
import { ExerciseRenderer } from '../src/components/exercises/ExerciseRenderer';

export default function SolveScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    exerciseId?: string;
    levelId?: string;
    subtopicId?: string;
    difficulty?: string;
    mode?: string;
  }>();

  const mode: 'daily' | 'practice' = params.mode === 'daily' ? 'daily' : 'practice';
  const difficulty: Difficulty =
    params.difficulty === 'notebook' || params.difficulty === 'deep' ? params.difficulty : 'agile';
  const levelId = Number(params.levelId ?? 0);

  const { db, refresh } = useVectorDB();
  const [selection, setSelection] = useState<SessionExerciseSelection | null>(null);
  const [loading, setLoading] = useState(true);
  const [attemptResult, setAttemptResult] = useState<RecordAttemptResult | null>(null);
  const [excludeIds, setExcludeIds] = useState<string[]>([]);

  const loadExercise = useCallback(
    async (nextExcluded: string[], forceSkipExplicitId = false) => {
      if (!db) return;
      setLoading(true);
      setAttemptResult(null);
      try {
        if (params.exerciseId && !forceSkipExplicitId) {
          const explicit = await getCachedExerciseById(db, params.exerciseId);
          if (explicit) {
            setSelection({ exercise: explicit, source: 'github' });
            return;
          }
        }

        const [exercises, roadmap] = await Promise.all([
          getCachedExercisesForLevel(db, levelId),
          getRoadmapData(db),
        ]);
        const levelEntry = roadmap.find((r) => r.curriculum.level === levelId);

        if (mode === 'daily') {
          const todayIso = new Date().toISOString().slice(0, 10);
          setSelection(
            buildDailyChallengeExercise({
              dateIso: todayIso,
              levelId,
              difficulty,
              cachedExercises: exercises,
              curriculumLevel: levelEntry?.curriculum,
            })
          );
          return;
        }

        const next = pickNextPracticeExercise({
          levelId,
          difficulty,
          cachedExercises: exercises,
          curriculumLevel: levelEntry?.curriculum,
          coveredSubtopics: levelEntry?.ascension.coveredSubtopics ?? [],
          excludeIds: nextExcluded,
          preferredSubtopicId: !forceSkipExplicitId ? params.subtopicId : undefined,
          seed: Date.now() + nextExcluded.length * 997,
        });
        setSelection(next);
      } finally {
        setLoading(false);
      }
    },
    [db, difficulty, levelId, mode, params.exerciseId, params.subtopicId]
  );

  useEffect(() => {
    loadExercise([]);
  }, [loadExercise]);

  const handleComplete = async (outcome: {
    correct?: boolean;
    selfEvalOutcome?: SelfEvalOutcome;
  }) => {
    if (!db || !selection || attemptResult) return;

    const isSuccess =
      outcome.selfEvalOutcome !== undefined
        ? outcome.selfEvalOutcome !== 'failed'
        : outcome.correct === true;

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(
        isSuccess
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning
      ).catch(() => {});
    }

    const res = await recordCompletedAttempt(db, {
      exercise: selection.exercise,
      source: selection.source,
      mode,
      correct: outcome.correct,
      selfEvalOutcome: outcome.selfEvalOutcome,
    });
    setAttemptResult(res);
    setExcludeIds((prev) =>
      prev.includes(selection.exercise.id) ? prev : [...prev, selection.exercise.id]
    );
    refresh();
  };

  const handleNext = () => {
    const nextExcluded = selection
      ? Array.from(new Set([...excludeIds, selection.exercise.id]))
      : excludeIds;
    setExcludeIds(nextExcluded);
    loadExercise(nextExcluded, true);
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas p-6">
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text className="mt-3 text-xs text-slate-400">Preparando ejercicio…</Text>
      </View>
    );
  }

  if (!selection) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas p-6">
        <Text className="text-sm text-slate-400">
          No hay ejercicios disponibles para este nivel todavía.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-canvas"
      contentContainerClassName="p-4 pb-12"
      keyboardShouldPersistTaps="handled"
    >
      <ExerciseRenderer
        exercise={selection.exercise}
        source={selection.source}
        mode={mode}
        attemptResult={attemptResult}
        onComplete={handleComplete}
        onNext={handleNext}
        onClose={() => router.back()}
      />
    </ScrollView>
  );
}
