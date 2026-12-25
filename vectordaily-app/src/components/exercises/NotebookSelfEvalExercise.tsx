import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  evaluateNotebookCheckpoint,
  type NotebookSelfEvalPayload,
} from '../../engine/answerEvaluator';
import type { SelfEvalOutcome } from '../../progression/progressionEngine';
import { MathView } from '../math/MathView';
import { MathInputField, MathKeyboard } from './MathKeyboard';

export interface NotebookSelfEvalExerciseProps {
  payload: NotebookSelfEvalPayload;
  solutionStepsLatex: string[];
  examMode?: boolean;
  onComplete: (outcome: { selfEvalOutcome?: SelfEvalOutcome; correct?: boolean }) => void;
}

export function NotebookSelfEvalExercise({
  payload,
  solutionStepsLatex,
  examMode = false,
  onComplete,
}: NotebookSelfEvalExerciseProps) {
  const hasCheckpoint = Boolean(payload.checkpointPromptLatex && payload.checkpointAnswer);
  const [checkpointInput, setCheckpointInput] = useState('');
  const [checkpointStatus, setCheckpointStatus] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [revealed, setRevealed] = useState(false);
  const [checkedItems, setCheckedItems] = useState<boolean[]>(() =>
    payload.selfEvalRubric.map(() => false)
  );
  const [selectedOutcome, setSelectedOutcome] = useState<SelfEvalOutcome | null>(null);

  const handleCheckCheckpoint = () => {
    if (!checkpointInput.trim()) return;
    const res = evaluateNotebookCheckpoint(payload, checkpointInput);
    setCheckpointStatus(res.correct ? 'correct' : 'incorrect');
    if (examMode && selectedOutcome === null) {
      setRevealed(true);
      setSelectedOutcome(res.correct ? 'mastered' : 'failed');
      onComplete({ correct: res.correct });
    }
  };

  const toggleRubric = (idx: number) => {
    setCheckedItems((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const handleChooseOutcome = (outcome: SelfEvalOutcome) => {
    if (selectedOutcome !== null) return;
    setSelectedOutcome(outcome);
    if (examMode) {
      onComplete({ correct: outcome === 'mastered' });
    } else {
      onComplete({ selfEvalOutcome: outcome });
    }
  };

  return (
    <View className="gap-4">
      {!revealed ? (
        <View className="gap-4">
          <View className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <Text className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Modo Cuaderno (Papel y Lápiz)
            </Text>
            <Text className="mt-1 text-xs leading-5 text-slate-200">
              Resuelve el problema completo en tu libreta antes de revelar la solución para
              autoevaluarte con honestidad (estilo Anki).
            </Text>
          </View>

          {hasCheckpoint ? (
            <View className="gap-3 rounded-2xl border border-slate-800 bg-surface p-4">
              <Text className="text-xs font-semibold text-slate-400">
                Checkpoint opcional antes de ver la solución:
              </Text>
              <MathView
                latex={payload.checkpointPromptLatex!}
                displayMode={false}
                fontSize={15}
                minHeight={40}
              />
              <MathInputField
                value={checkpointInput}
                onChangeText={setCheckpointInput}
                placeholder="Valor de control…"
                status={checkpointStatus}
                onSubmitEditing={handleCheckCheckpoint}
              />
              {checkpointStatus === 'correct' ? (
                <Text className="text-xs font-bold text-emerald-300">
                  ✓ ¡Checkpoint correcto! Ahora revela y verifica tus pasos.
                </Text>
              ) : checkpointStatus === 'incorrect' ? (
                <Text className="text-xs font-bold text-rose-300">
                  No coincide ({payload.checkpointAnswer} esperado). Puedes reintentar o revelar.
                </Text>
              ) : null}

              <MathKeyboard
                onInsert={(tok) => setCheckpointInput((prev) => prev + tok)}
                onBackspace={() => setCheckpointInput((prev) => prev.slice(0, -1))}
                onClear={() => {
                  setCheckpointInput('');
                  setCheckpointStatus('idle');
                }}
                onSubmit={handleCheckCheckpoint}
                submitLabel={examMode ? 'Enviar respuesta de examen' : 'Comprobar checkpoint'}
                disabled={!checkpointInput.trim()}
              />
            </View>
          ) : null}

          {!examMode || !hasCheckpoint ? (
            <Pressable
              onPress={() => setRevealed(true)}
              className="items-center rounded-xl border border-sky-500/50 bg-sky-500/15 py-3.5"
            >
              <Text className="text-sm font-bold text-sky-300">
                Revelar solución y autoevaluar
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View className="gap-4">
          <View className="rounded-2xl border border-slate-800 bg-surface p-4">
            <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-accent">
              Solución paso a paso
            </Text>
            <View className="gap-1">
              {solutionStepsLatex.map((step, idx) => (
                <MathView key={idx} latex={step} displayMode={false} fontSize={14} minHeight={36} />
              ))}
            </View>
          </View>

          <View className="rounded-2xl border border-slate-800 bg-surface p-4">
            <Text className="mb-2 text-sm font-bold text-slate-100">
              Rúbrica de revisión en tu libreta
            </Text>
            <View className="gap-2">
              {payload.selfEvalRubric.map((item, idx) => {
                const checked = checkedItems[idx];
                return (
                  <Pressable
                    key={idx}
                    onPress={() => toggleRubric(idx)}
                    className={`flex-row items-start gap-2.5 rounded-xl border p-3 ${
                      checked
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-950/60'
                    }`}
                  >
                    <Text
                      className={`text-sm font-bold ${
                        checked ? 'text-emerald-300' : 'text-slate-500'
                      }`}
                    >
                      {checked ? '✓' : '○'}
                    </Text>
                    <Text className="flex-1 text-xs leading-5 text-slate-200">{item}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {selectedOutcome === null ? (
            <View className="gap-2.5">
              <Text className="text-center text-xs font-semibold text-slate-400">
                ¿Cómo te fue en tu cuaderno?
              </Text>
              <Pressable
                onPress={() => handleChooseOutcome('mastered')}
                className="items-center rounded-xl border border-emerald-500/50 bg-emerald-500/20 py-3.5"
              >
                <Text className="text-sm font-bold text-emerald-300">
                  Dominado · 100% PD
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleChooseOutcome('minor_sign_error')}
                className="items-center rounded-xl border border-amber-500/50 bg-amber-500/15 py-3.5"
              >
                <Text className="text-sm font-bold text-amber-300">
                  Error menor de signo · 50% PD (sugiere repaso)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleChooseOutcome('failed')}
                className="items-center rounded-xl border border-rose-500/50 bg-rose-500/15 py-3.5"
              >
                <Text className="text-sm font-bold text-rose-300">
                  No me salió · 0 PD (va a Bóveda de Errores)
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="rounded-xl border border-slate-700 bg-slate-900 p-3">
              <Text className="text-center text-xs font-semibold text-slate-200">
                Autoevaluación registrada:{' '}
                {selectedOutcome === 'mastered'
                  ? 'Dominado (100% PD)'
                  : selectedOutcome === 'minor_sign_error'
                    ? 'Error menor de signo (50% PD)'
                    : 'No me salió (añadido a Bóveda de Errores)'}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
