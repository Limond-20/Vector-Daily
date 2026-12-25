import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  evaluateNumericExpression,
  type NumericExpressionPayload,
} from '../../engine/answerEvaluator';
import { MathView } from '../math/MathView';
import { MathInputField, MathKeyboard } from './MathKeyboard';

export interface NumericExpressionExerciseProps {
  payload: NumericExpressionPayload;
  solutionStepsLatex: string[];
  onComplete: (outcome: { correct: boolean }) => void;
}

export function NumericExpressionExercise({
  payload,
  solutionStepsLatex,
  onComplete,
}: NumericExpressionExerciseProps) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<'idle' | 'correct' | 'incorrect'>('idle');

  const allowVariables = useMemo(
    () => payload.acceptedAnswers.some((ans) => /[a-zA-Z]/.test(ans) && !/^(pi|e)$/i.test(ans)),
    [payload.acceptedAnswers]
  );

  const handleSubmit = () => {
    if (result !== 'idle' || !value.trim()) return;
    const evaluation = evaluateNumericExpression(payload, value);
    setResult(evaluation.correct ? 'correct' : 'incorrect');
    onComplete({ correct: evaluation.correct });
  };

  return (
    <View className="gap-4">
      <MathInputField
        label="Tu respuesta (acepta enteros, decimales o fracciones como 3/5)"
        value={value}
        onChangeText={setValue}
        placeholder="Ej: -13 o 5/6"
        status={result}
        editable={result === 'idle'}
        onSubmitEditing={handleSubmit}
      />

      {result === 'idle' ? (
        <MathKeyboard
          onInsert={(tok) => setValue((prev) => prev + tok)}
          onBackspace={() => setValue((prev) => prev.slice(0, -1))}
          onClear={() => setValue('')}
          onSubmit={handleSubmit}
          allowVariables={allowVariables}
          disabled={!value.trim()}
          submitLabel="Verificar respuesta"
        />
      ) : (
        <View
          className={`rounded-2xl border p-4 ${
            result === 'correct'
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : 'border-rose-500/50 bg-rose-500/10'
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              result === 'correct' ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {result === 'correct'
              ? '¡Exacto! Respuesta correcta.'
              : `No coincide. Respuesta esperada: ${payload.acceptedAnswers[0]}`}
          </Text>

          <Text className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Solución paso a paso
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
