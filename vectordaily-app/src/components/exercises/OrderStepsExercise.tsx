import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  createDerangedOrder,
  evaluateOrderSteps,
  type OrderStepsPayload,
} from '../../engine/answerEvaluator';
import { MathView } from '../math/MathView';

export interface OrderStepsExerciseProps {
  payload: OrderStepsPayload;
  solutionStepsLatex: string[];
  onComplete: (outcome: { correct: boolean }) => void;
}

export function OrderStepsExercise({
  payload,
  solutionStepsLatex,
  onComplete,
}: OrderStepsExerciseProps) {
  const [order, setOrder] = useState<number[]>(() =>
    createDerangedOrder(payload.orderedBlocksLatex.length)
  );
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<{ correct: boolean; stepResults: boolean[] } | null>(
    null
  );

  const tap = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  const swapPositions = (a: number, b: number) => {
    if (a === b || submitted) return;
    tap();
    setOrder((prev) => {
      const next = [...prev];
      const tmp = next[a]!;
      next[a] = next[b]!;
      next[b] = tmp;
      return next;
    });
    setSelectedSlot(null);
  };

  const handleCardPress = (pos: number) => {
    if (submitted) return;
    if (selectedSlot === null) {
      tap();
      setSelectedSlot(pos);
    } else if (selectedSlot === pos) {
      setSelectedSlot(null);
    } else {
      swapPositions(selectedSlot, pos);
    }
  };

  const handleVerify = () => {
    if (submitted) return;
    tap();
    const candidateBlocks = order.map((origIdx) => payload.orderedBlocksLatex[origIdx]!);
    const res = evaluateOrderSteps(payload, candidateBlocks);
    setSubmitted(res);
    onComplete({ correct: res.correct });
  };

  return (
    <View className="gap-4">
      <Text className="text-xs font-semibold text-slate-400">
        Usa las flechas ↑ ↓ o toca dos pasos para intercambiarlos y reconstruir la derivación.
      </Text>

      <View className="gap-2.5">
        {order.map((origIdx, pos) => {
          const isSelected = selectedSlot === pos;
          const stepOk = submitted?.stepResults[pos];
          const cardClass = submitted
            ? stepOk
              ? 'border-emerald-500/60 bg-emerald-500/15'
              : 'border-rose-500/60 bg-rose-500/15'
            : isSelected
              ? 'border-sky-400 bg-sky-500/15'
              : 'border-slate-800 bg-surface';

          return (
            <Pressable
              key={origIdx}
              disabled={submitted !== null}
              onPress={() => handleCardPress(pos)}
              className={`flex-row items-center gap-2 rounded-2xl border p-3 ${cardClass}`}
            >
              <View className="h-7 w-7 items-center justify-center rounded-full bg-slate-900">
                <Text className="text-xs font-bold text-accent">{pos + 1}</Text>
              </View>

              <View className="flex-1">
                <MathView
                  latex={payload.orderedBlocksLatex[origIdx]!}
                  displayMode={false}
                  fontSize={14}
                  minHeight={36}
                />
              </View>

              {!submitted ? (
                <View className="gap-1">
                  <Pressable
                    disabled={pos === 0}
                    onPress={() => swapPositions(pos, pos - 1)}
                    className={`rounded-lg border px-2.5 py-1 ${
                      pos === 0
                        ? 'border-slate-800 bg-slate-900/40'
                        : 'border-slate-700 bg-slate-800'
                    }`}
                  >
                    <Text className={`text-xs font-bold ${pos === 0 ? 'text-slate-600' : 'text-slate-100'}`}>
                      ↑
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={pos === order.length - 1}
                    onPress={() => swapPositions(pos, pos + 1)}
                    className={`rounded-lg border px-2.5 py-1 ${
                      pos === order.length - 1
                        ? 'border-slate-800 bg-slate-900/40'
                        : 'border-slate-700 bg-slate-800'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        pos === order.length - 1 ? 'text-slate-600' : 'text-slate-100'
                      }`}
                    >
                      ↓
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Text className={`text-sm font-bold ${stepOk ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {stepOk ? '✓' : '✕'}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {!submitted ? (
        <Pressable onPress={handleVerify} className="items-center rounded-xl bg-accentDeep py-3.5">
          <Text className="text-sm font-bold text-white">Verificar orden</Text>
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
              ? '¡Secuencia exacta! Derivación reconstruida correctamente.'
              : 'Al menos un paso quedó fuera de lugar. Revisa el orden correcto:'}
          </Text>
          {!submitted.correct ? (
            <View className="mt-3 gap-1">
              {solutionStepsLatex.map((step, idx) => (
                <MathView key={idx} latex={step} displayMode={false} fontSize={14} minHeight={36} />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}
