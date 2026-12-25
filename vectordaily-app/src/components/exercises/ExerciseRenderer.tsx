import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { BaseExercise } from '../../types/content';
import type { RecordAttemptResult } from '../../db/client';
import type { SelfEvalOutcome } from '../../progression/progressionEngine';
import { MathView } from '../math/MathView';
import { NumericExpressionExercise } from './NumericExpressionExercise';
import { VectorMatrixFillExercise } from './VectorMatrixFillExercise';
import { NotebookSelfEvalExercise } from './NotebookSelfEvalExercise';
import { MultiStepExercise } from './MultiStepExercise';
import { FindTheErrorExercise } from './FindTheErrorExercise';
import { OrderStepsExercise } from './OrderStepsExercise';
import { VisualConceptualExercise } from './VisualConceptualExercise';
import { CodeBridgeExercise } from './CodeBridgeExercise';

export interface ExerciseRendererProps {
  exercise: BaseExercise;
  source: 'github' | 'parametric';
  mode: 'daily' | 'practice';
  attemptResult: RecordAttemptResult | null;
  examMode?: boolean;
  examProgress?: { current: number; total: number };
  examFooter?: React.ReactNode;
  onComplete: (outcome: { correct?: boolean; selfEvalOutcome?: SelfEvalOutcome }) => void;
  onNext: () => void;
  onClose: () => void;
}

const DIFF_LABELS: Record<string, string> = {
  agile: 'Ágil',
  notebook: 'Cuaderno',
  deep: 'Profundo',
};

export function ExerciseRenderer({
  exercise,
  source,
  mode,
  attemptResult,
  examMode = false,
  examProgress,
  examFooter,
  onComplete,
  onNext,
  onClose,
}: ExerciseRendererProps) {
  const [hintsShown, setHintsShown] = useState(0);
  const totalHints = exercise.hintsLatex.length;

  const renderInteractiveBody = () => {
    switch (exercise.payload.kind) {
      case 'numeric_expression':
        return (
          <NumericExpressionExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            onComplete={onComplete}
          />
        );
      case 'vector_matrix_fill':
        return (
          <VectorMatrixFillExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            onComplete={onComplete}
          />
        );
      case 'notebook_self_eval':
        return (
          <NotebookSelfEvalExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            examMode={examMode}
            onComplete={onComplete}
          />
        );
      case 'multi_step':
        return (
          <MultiStepExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            examMode={examMode}
            onComplete={onComplete}
          />
        );
      case 'find_the_error':
        return (
          <FindTheErrorExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            onComplete={onComplete}
          />
        );
      case 'order_steps':
        return (
          <OrderStepsExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            onComplete={onComplete}
          />
        );
      case 'visual_conceptual':
        return (
          <VisualConceptualExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            onComplete={onComplete}
          />
        );
      case 'code_bridge':
        return (
          <CodeBridgeExercise
            key={exercise.id}
            payload={exercise.payload}
            solutionStepsLatex={exercise.solutionStepsLatex}
            onComplete={onComplete}
          />
        );
    }
  };

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <View className="rounded-full bg-sky-500/20 px-3 py-1">
            <Text className="text-xs font-bold text-sky-300">
              Nivel {exercise.level} · {exercise.subtopicId}
            </Text>
          </View>
          {examMode && examProgress ? (
            <View className="rounded-full bg-amber-500/20 px-2.5 py-1">
              <Text className="text-[11px] font-bold text-amber-300">
                Examen {examProgress.current}/{examProgress.total} · Sin pistas
              </Text>
            </View>
          ) : (
            <View className="rounded-full bg-slate-800 px-2.5 py-1">
              <Text className="text-[11px] font-semibold text-slate-300">
                {DIFF_LABELS[exercise.difficulty] ?? exercise.difficulty}
              </Text>
            </View>
          )}
        </View>
        <View className="rounded-full border border-slate-700 px-2.5 py-1">
          <Text className="text-[11px] font-semibold text-slate-400">
            {source === 'parametric' ? 'Paramétrico ∞' : 'GitHub'}
          </Text>
        </View>
      </View>

      <Text className="text-2xl font-bold text-slate-100">{exercise.title}</Text>

      <View className="rounded-2xl border border-slate-800 bg-surface p-3">
        <MathView latex={exercise.statementLatex} fontSize={17} minHeight={68} />
      </View>

      {renderInteractiveBody()}

      {examMode ? examFooter : null}

      {!examMode && attemptResult ? (
        <View className="gap-3 rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4">
          <View className="flex-row flex-wrap items-center gap-2">
            <View className="rounded-full bg-sky-500/25 px-3 py-1">
              <Text className="text-xs font-bold text-sky-200">
                +{attemptResult.reward.masteryPoints} PD
              </Text>
            </View>
            <View className="rounded-full bg-emerald-500/25 px-3 py-1">
              <Text className="text-xs font-bold text-emerald-200">
                +{attemptResult.reward.xp} XP
              </Text>
            </View>
            {attemptResult.dailyNewlyCompleted ? (
              <View className="rounded-full bg-amber-500/25 px-3 py-1">
                <Text className="text-xs font-bold text-amber-200">
                  🔥 Racha: {attemptResult.newStreak} días
                </Text>
              </View>
            ) : null}
          </View>

          <Text className="text-xs text-slate-300">
            Progreso del nivel: {attemptResult.newMasteryPoints} /{' '}
            {attemptResult.targetMasteryPoints} PD
            {attemptResult.freezeConsumed ? ' · Se usó 1 congelador de racha.' : ''}
            {attemptResult.reward.addToErrorVault ? ' · Guardado en Bóveda de Errores.' : ''}
          </Text>

          <View className="flex-row gap-2.5">
            {mode === 'practice' ? (
              <Pressable
                onPress={onNext}
                className="flex-1 items-center rounded-xl bg-accentDeep py-3"
              >
                <Text className="text-sm font-bold text-white">Siguiente ejercicio</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={onClose}
              className="flex-1 items-center rounded-xl border border-slate-700 bg-slate-900 py-3"
            >
              <Text className="text-sm font-bold text-slate-100">Volver a Hoy</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {!examMode && hintsShown > 0 ? (
        <View className="gap-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
          <Text className="text-xs font-bold text-amber-300">
            Pistas ({hintsShown}/{totalHints})
          </Text>
          {exercise.hintsLatex.slice(0, hintsShown).map((hint, idx) => (
            <Text key={idx} className="text-xs leading-5 text-slate-200">
              {idx + 1}. {hint}
            </Text>
          ))}
        </View>
      ) : null}

      {!examMode && hintsShown < totalHints && !attemptResult ? (
        <Pressable
          onPress={() => setHintsShown((h) => Math.min(totalHints, h + 1))}
          className="items-center rounded-xl border border-slate-700 bg-slate-900 py-2.5"
        >
          <Text className="text-xs font-semibold text-amber-300">
            💡 Ver pista ({hintsShown + 1}/{totalHints})
          </Text>
        </Pressable>
      ) : null}

      <View className="rounded-2xl border border-sky-500/25 bg-sky-500/10 p-3.5">
        <Text className="text-xs font-bold text-sky-300">¿Dónde se usa esto en IA?</Text>
        <Text className="mt-1 text-xs leading-5 text-slate-200">{exercise.aiContext}</Text>
      </View>
    </View>
  );
}
