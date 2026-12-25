import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  evaluateMultiStepItem,
  type MultiStepPayload,
} from '../../engine/answerEvaluator';
import { MathView } from '../math/MathView';
import { MathInputField, MathKeyboard } from './MathKeyboard';

export interface MultiStepExerciseProps {
  payload: MultiStepPayload;
  solutionStepsLatex: string[];
  examMode?: boolean;
  onComplete: (outcome: { correct: boolean }) => void;
}

export function MultiStepExercise({
  payload,
  solutionStepsLatex,
  examMode = false,
  onComplete,
}: MultiStepExerciseProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [completedSummaries, setCompletedSummaries] = useState<
    Array<{ promptLatex: string; ok: boolean; answerLabel: string }>
  >([]);
  const [textInput, setTextInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [attemptsOnStep, setAttemptsOnStep] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showStepHint, setShowStepHint] = useState(false);
  const [failedAnyStep, setFailedAnyStep] = useState(false);
  const [finished, setFinished] = useState(false);

  const currentStep = payload.steps[stepIdx];

  const advanceStep = (ok: boolean, answerLabel: string) => {
    const nextSummaries = [
      ...completedSummaries,
      { promptLatex: currentStep!.promptLatex, ok, answerLabel },
    ];
    const nextFailed = failedAnyStep || !ok;

    setCompletedSummaries(nextSummaries);
    setFailedAnyStep(nextFailed);
    setTextInput('');
    setSelectedChoice(null);
    setAttemptsOnStep(0);
    setFeedback(null);
    setShowStepHint(false);

    if (stepIdx + 1 >= payload.steps.length) {
      setFinished(true);
      onComplete({ correct: !nextFailed });
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  const handleCheck = (choiceOverride?: string) => {
    if (!currentStep || finished) return;
    const rawValue = currentStep.inputKind === 'choice' ? choiceOverride ?? selectedChoice ?? '' : textInput;
    if (!rawValue.trim()) return;

    const ok = evaluateMultiStepItem(currentStep, rawValue);
    if (ok) {
      advanceStep(true, rawValue);
      return;
    }

    const nextAttempts = attemptsOnStep + 1;
    setAttemptsOnStep(nextAttempts);

    if (examMode || nextAttempts >= 2) {
      const expectedStr = Array.isArray(currentStep.expected)
        ? currentStep.expected.join(', ')
        : currentStep.expected;
      advanceStep(false, `Esperado: ${expectedStr}`);
    } else {
      if (currentStep.hintLatex) setShowStepHint(true);
      setFeedback('Inténtalo una vez más. Revisa el paso y la pista.');
    }
  };

  return (
    <View className="gap-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-bold uppercase tracking-wider text-violet-300">
          Multi-Paso Encadenado
        </Text>
        <Text className="text-xs font-semibold text-slate-400">
          Paso {Math.min(stepIdx + 1, payload.steps.length)} / {payload.steps.length}
        </Text>
      </View>

      {completedSummaries.map((item, idx) => (
        <View
          key={idx}
          className={`rounded-xl border p-3 ${
            item.ok
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-rose-500/40 bg-rose-500/10'
          }`}
        >
          <Text
            className={`text-xs font-bold ${item.ok ? 'text-emerald-300' : 'text-rose-300'}`}
          >
            {item.ok ? `✓ Paso ${idx + 1} completado` : `✕ Paso ${idx + 1} — ${item.answerLabel}`}
          </Text>
        </View>
      ))}

      {!finished && currentStep ? (
        <View className="gap-3 rounded-2xl border border-slate-800 bg-surface p-4">
          <MathView latex={currentStep.promptLatex} displayMode={false} fontSize={15} minHeight={44} />

          {showStepHint && currentStep.hintLatex ? (
            <View className="rounded-xl bg-amber-500/10 p-2.5">
              <Text className="text-xs text-amber-200">💡 {currentStep.hintLatex}</Text>
            </View>
          ) : null}

          {feedback ? (
            <Text className="text-xs font-bold text-rose-300">{feedback}</Text>
          ) : null}

          {currentStep.inputKind === 'choice' && currentStep.optionsLatex ? (
            <View className="gap-2">
              {currentStep.optionsLatex.map((opt, idx) => {
                const isSelected = selectedChoice === opt;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      setSelectedChoice(opt);
                      handleCheck(opt);
                    }}
                    className={`rounded-xl border px-3 py-2 ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/20'
                        : 'border-slate-700 bg-slate-950/70'
                    }`}
                  >
                    <MathView latex={opt} displayMode={false} fontSize={14} minHeight={34} />
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View className="gap-3">
              <MathInputField
                label={
                  currentStep.inputKind === 'vector'
                    ? 'Escribe las componentes separadas por coma (ej: 3, 2)'
                    : 'Tu respuesta numérica'
                }
                value={textInput}
                onChangeText={setTextInput}
                placeholder={currentStep.inputKind === 'vector' ? '3, 2' : 'Valor…'}
                status={feedback ? 'incorrect' : 'idle'}
                onSubmitEditing={() => handleCheck()}
              />
              <MathKeyboard
                onInsert={(tok) => setTextInput((prev) => prev + tok)}
                onBackspace={() => setTextInput((prev) => prev.slice(0, -1))}
                onClear={() => setTextInput('')}
                onSubmit={() => handleCheck()}
                submitLabel="Comprobar paso"
                disabled={!textInput.trim()}
              />
            </View>
          )}
        </View>
      ) : (
        <View
          className={`rounded-2xl border p-4 ${
            !failedAnyStep
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : 'border-rose-500/50 bg-rose-500/10'
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              !failedAnyStep ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {!failedAnyStep
              ? '¡Todos los pasos dominados!'
              : 'Problema terminado — se registró en la Bóveda de Errores para reforzar.'}
          </Text>
          <Text className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Desarrollo completo
          </Text>
          <View className="gap-1">
            {solutionStepsLatex.map((step, idx) => (
              <MathView key={idx} latex={step} displayMode={false} fontSize={14} minHeight={36} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
