import React, { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  evaluateCodeBridge,
  type CodeBridgePayload,
} from '../../engine/answerEvaluator';
import { MathView } from '../math/MathView';
import { CodeSnippetBlock } from './CodeSnippetBlock';

export interface CodeBridgeExerciseProps {
  payload: CodeBridgePayload;
  solutionStepsLatex: string[];
  onComplete: (outcome: { correct: boolean }) => void;
}

const MODE_LABELS: Record<CodeBridgePayload['questionMode'], string> = {
  predict_shape: 'Predecir shape',
  match_code: 'Relacionar código',
  fill_blank: 'Completar salida',
};

export function CodeBridgeExercise({
  payload,
  solutionStepsLatex,
  onComplete,
}: CodeBridgeExerciseProps) {
  const [answer, setAnswer] = useState('');
  const [submitted, setSubmitted] = useState<{ correct: boolean } | null>(null);

  const hasOptions = Boolean(payload.options && payload.options.length > 0);

  const tap = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  const handleSubmit = (override?: string) => {
    if (submitted) return;
    const val = override ?? answer;
    if (!val.trim()) return;
    tap();
    const res = evaluateCodeBridge(payload, val);
    setSubmitted({ correct: res.correct });
    onComplete({ correct: res.correct });
  };

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-2">
        <View className="rounded-full bg-violet-500/20 px-3 py-1">
          <Text className="text-[11px] font-bold text-violet-300">
            {MODE_LABELS[payload.questionMode]}
          </Text>
        </View>
      </View>

      {payload.codeSnippet ? (
        <CodeSnippetBlock language={payload.language} code={payload.codeSnippet} />
      ) : null}

      {hasOptions ? (
        <View className="gap-2">
          {payload.options!.map((opt, idx) => {
            const isSelected = answer === opt;
            const isExpected =
              opt.trim() === payload.expectedAnswer.trim();

            let cardClass = 'border-slate-800 bg-surface';
            if (submitted) {
              if (isExpected) cardClass = 'border-emerald-500/60 bg-emerald-500/15';
              else if (isSelected && !isExpected) cardClass = 'border-rose-500/60 bg-rose-500/15';
            } else if (isSelected) {
              cardClass = 'border-sky-400 bg-sky-500/15';
            }

            return (
              <Pressable
                key={idx}
                disabled={submitted !== null}
                onPress={() => {
                  tap();
                  setAnswer(opt);
                }}
                className={`rounded-xl border px-4 py-3 ${cardClass}`}
              >
                <Text className="font-mono text-sm font-bold text-slate-100">{opt}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View className="rounded-xl border border-sky-500/50 bg-slate-950 px-3.5 py-2.5">
          <TextInput
            value={answer}
            onChangeText={setAnswer}
            placeholder="Ej: (2, 3) o 2.2"
            placeholderTextColor="#475569"
            editable={submitted === null}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={() => handleSubmit()}
            className="font-mono text-base font-bold text-slate-100"
          />
        </View>
      )}

      {!submitted ? (
        <Pressable
          disabled={!answer.trim()}
          onPress={() => handleSubmit()}
          className={`items-center rounded-xl py-3.5 ${
            answer.trim() ? 'bg-accentDeep' : 'bg-slate-800'
          }`}
        >
          <Text className={`text-sm font-bold ${answer.trim() ? 'text-white' : 'text-slate-500'}`}>
            Verificar código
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
              ? '¡Exacto! Álgebra y código sincronizados.'
              : `Respuesta esperada: ${payload.expectedAnswer}`}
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
