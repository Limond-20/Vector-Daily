import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  evaluateVisualConceptual,
  type VisualConceptualPayload,
} from '../../engine/answerEvaluator';
import { GeometricPlaneSvg } from '../math/GeometricPlaneSvg';
import { MathView } from '../math/MathView';

export interface VisualConceptualExerciseProps {
  payload: VisualConceptualPayload;
  solutionStepsLatex: string[];
  onComplete: (outcome: { correct: boolean }) => void;
}

export function VisualConceptualExercise({
  payload,
  solutionStepsLatex,
  onComplete,
}: VisualConceptualExerciseProps) {
  const isTrueFalse = payload.variant === 'true_false_justify';
  const [truthChoice, setTruthChoice] = useState<boolean | undefined>(undefined);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<{
    correct: boolean;
    choiceCorrect: boolean;
    optionCorrect: boolean;
  } | null>(null);

  const tap = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  const canSubmit =
    selectedOption !== null && (!isTrueFalse || truthChoice !== undefined);

  const handleSubmit = () => {
    if (submitted || !canSubmit || selectedOption === null) return;
    tap();
    const res = evaluateVisualConceptual(payload, {
      selectedOptionIndex: selectedOption,
      selectedTruthValue: truthChoice,
    });
    setSubmitted(res);
    onComplete({ correct: res.correct });
  };

  return (
    <View className="gap-4">
      {payload.variant === 'svg_transform' && payload.svgConfig ? (
        <GeometricPlaneSvg
          config={payload.svgConfig}
          showTransformed={submitted !== null}
        />
      ) : null}

      {isTrueFalse ? (
        <View className="gap-2">
          <Text className="text-xs font-bold uppercase tracking-wider text-sky-300">
            1. ¿La afirmación es verdadera o falsa?
          </Text>
          <View className="flex-row gap-3">
            {[
              { value: true, label: 'Verdadero' },
              { value: false, label: 'Falso' },
            ].map((btn) => {
              const isSelected = truthChoice === btn.value;
              const isActual = payload.statementChoice === btn.value;
              let btnClass = 'border-slate-800 bg-surface';
              if (submitted) {
                if (isActual) btnClass = 'border-emerald-500/60 bg-emerald-500/20';
                else if (isSelected && !isActual) btnClass = 'border-rose-500/60 bg-rose-500/20';
              } else if (isSelected) {
                btnClass = 'border-sky-400 bg-sky-500/20';
              }

              return (
                <Pressable
                  key={String(btn.value)}
                  disabled={submitted !== null}
                  onPress={() => {
                    tap();
                    setTruthChoice(btn.value);
                  }}
                  className={`flex-1 items-center rounded-xl border py-3.5 ${btnClass}`}
                >
                  <Text className="text-sm font-bold text-slate-100">{btn.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View className="gap-2">
        <Text className="text-xs font-bold uppercase tracking-wider text-sky-300">
          {isTrueFalse ? '2. Elige la justificación correcta' : 'Elige la interpretación correcta'}
        </Text>
        {payload.justificationOptionsLatex.map((optLatex, idx) => {
          const isSelected = selectedOption === idx;
          const isActual = idx === payload.correctOptionIndex;

          let cardClass = 'border-slate-800 bg-surface';
          if (submitted) {
            if (isActual) cardClass = 'border-emerald-500/60 bg-emerald-500/15';
            else if (isSelected && !isActual) cardClass = 'border-rose-500/60 bg-rose-500/15';
          } else if (isSelected) {
            cardClass = 'border-sky-400 bg-sky-500/15';
          }

          return (
            <Pressable
              key={idx}
              disabled={submitted !== null}
              onPress={() => {
                tap();
                setSelectedOption(idx);
              }}
              className={`rounded-xl border px-3 py-2 ${cardClass}`}
            >
              <MathView latex={optLatex} displayMode={false} fontSize={14} minHeight={36} />
            </Pressable>
          );
        })}
      </View>

      {!submitted ? (
        <Pressable
          disabled={!canSubmit}
          onPress={handleSubmit}
          className={`items-center rounded-xl py-3.5 ${
            canSubmit ? 'bg-accentDeep' : 'bg-slate-800'
          }`}
        >
          <Text className={`text-sm font-bold ${canSubmit ? 'text-white' : 'text-slate-500'}`}>
            Verificar respuesta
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
              ? '¡Intuición sólida! Respuesta correcta.'
              : 'Revisa la explicación geométrica y conceptual:'}
          </Text>
          <View className="mt-3 gap-1">
            {solutionStepsLatex.map((step, idx) => (
              <MathView key={idx} latex={step} displayMode={false} fontSize={14} minHeight={36} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
