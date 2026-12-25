import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  evaluateFindTheError,
  type FindTheErrorPayload,
} from '../../engine/answerEvaluator';
import { MathView } from '../math/MathView';

export interface FindTheErrorExerciseProps {
  payload: FindTheErrorPayload;
  solutionStepsLatex: string[];
  onComplete: (outcome: { correct: boolean }) => void;
}

export function FindTheErrorExercise({
  payload,
  solutionStepsLatex,
  onComplete,
}: FindTheErrorExerciseProps) {
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [selectedReason, setSelectedReason] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<{
    correct: boolean;
    lineCorrect: boolean;
    reasonCorrect: boolean;
  } | null>(null);

  const tap = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  const handleSubmit = () => {
    if (submitted || selectedLine === null || selectedReason === null) return;
    tap();
    const res = evaluateFindTheError(payload, selectedLine, selectedReason);
    setSubmitted(res);
    onComplete({ correct: res.correct });
  };

  return (
    <View className="gap-4">
      <View className="gap-2">
        <Text className="text-xs font-bold uppercase tracking-wider text-rose-300">
          1. Toca la línea donde aparece el error
        </Text>
        {payload.linesLatex.map((line, idx) => {
          const isSelected = selectedLine === idx;
          const isActualError = idx === payload.errorLineIndex;

          let cardClass = 'border-slate-800 bg-surface';
          if (submitted) {
            if (isActualError) cardClass = 'border-emerald-500/60 bg-emerald-500/15';
            else if (isSelected && !isActualError) cardClass = 'border-rose-500/60 bg-rose-500/15';
          } else if (isSelected) {
            cardClass = 'border-rose-400 bg-rose-500/15';
          }

          return (
            <Pressable
              key={idx}
              disabled={submitted !== null}
              onPress={() => {
                tap();
                setSelectedLine(idx);
              }}
              className={`rounded-2xl border p-3 ${cardClass}`}
            >
              <View className="mb-1 flex-row items-center justify-between">
                <Text className="text-[11px] font-bold text-slate-400">Línea {idx + 1}</Text>
                {submitted && isActualError ? (
                  <Text className="text-[11px] font-bold text-emerald-300">← Error real</Text>
                ) : isSelected && !submitted ? (
                  <Text className="text-[11px] font-bold text-rose-300">Seleccionada</Text>
                ) : null}
              </View>
              <MathView latex={line} displayMode={false} fontSize={15} minHeight={36} />
            </Pressable>
          );
        })}
      </View>

      <View className="gap-2">
        <Text className="text-xs font-bold uppercase tracking-wider text-sky-300">
          2. ¿Por qué es incorrecta esa línea?
        </Text>
        {payload.reasonOptions.map((reason, idx) => {
          const isSelected = selectedReason === idx;
          const isCorrectReason = idx === payload.correctReasonIndex;

          let cardClass = 'border-slate-800 bg-surface';
          if (submitted) {
            if (isCorrectReason) cardClass = 'border-emerald-500/60 bg-emerald-500/15';
            else if (isSelected && !isCorrectReason) cardClass = 'border-rose-500/60 bg-rose-500/15';
          } else if (isSelected) {
            cardClass = 'border-sky-400 bg-sky-500/15';
          }

          return (
            <Pressable
              key={idx}
              disabled={submitted !== null}
              onPress={() => {
                tap();
                setSelectedReason(idx);
              }}
              className={`flex-row items-start gap-2.5 rounded-xl border p-3.5 ${cardClass}`}
            >
              <Text className="mt-0.5 text-xs font-bold text-slate-400">
                {isSelected ? '●' : '○'}
              </Text>
              <Text className="flex-1 text-xs leading-5 text-slate-200">{reason}</Text>
            </Pressable>
          );
        })}
      </View>

      {!submitted ? (
        <Pressable
          disabled={selectedLine === null || selectedReason === null}
          onPress={handleSubmit}
          className={`items-center rounded-xl py-3.5 ${
            selectedLine === null || selectedReason === null ? 'bg-slate-800' : 'bg-accentDeep'
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              selectedLine === null || selectedReason === null ? 'text-slate-500' : 'text-white'
            }`}
          >
            Verificar diagnóstico
          </Text>
        </Pressable>
      ) : (
        <View
          className={`rounded-2xl border p-4 ${
            submitted.correct
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : 'border-rose-500/50 bg-rose-500/10'
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              submitted.correct ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {submitted.correct
              ? '¡Ojo clínico! Detectaste la línea y la razón exacta.'
              : !submitted.lineCorrect && !submitted.reasonCorrect
                ? `Revisa ambas: el error está en la línea ${payload.errorLineIndex + 1}.`
                : !submitted.lineCorrect
                  ? `Razón correcta, pero el error ocurrió en la línea ${payload.errorLineIndex + 1}.`
                  : 'Línea correcta, pero la justificación algebraica era otra.'}
          </Text>
          <Text className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Forma correcta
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
