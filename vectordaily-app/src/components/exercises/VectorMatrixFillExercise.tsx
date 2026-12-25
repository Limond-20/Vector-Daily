import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  evaluateVectorMatrixFill,
  type VectorMatrixFillPayload,
} from '../../engine/answerEvaluator';
import { MathView } from '../math/MathView';
import { MathKeyboard } from './MathKeyboard';

export interface VectorMatrixFillExerciseProps {
  payload: VectorMatrixFillPayload;
  solutionStepsLatex: string[];
  onComplete: (outcome: { correct: boolean }) => void;
}

export function VectorMatrixFillExercise({
  payload,
  solutionStepsLatex,
  onComplete,
}: VectorMatrixFillExerciseProps) {
  const isSingle = payload.mode === 'single_checkpoint' && payload.targetCell !== undefined;

  const editableCoords = useMemo(() => {
    if (isSingle && payload.targetCell) {
      return [{ row: payload.targetCell.row, col: payload.targetCell.col }];
    }
    const coords: Array<{ row: number; col: number }> = [];
    for (let r = 0; r < payload.rows; r += 1) {
      for (let c = 0; c < payload.cols; c += 1) {
        coords.push({ row: r, col: c });
      }
    }
    return coords;
  }, [isSingle, payload.cols, payload.rows, payload.targetCell]);

  const [grid, setGrid] = useState<string[][]>(() =>
    Array.from({ length: payload.rows }, () => Array.from({ length: payload.cols }, () => ''))
  );
  const [activeIdx, setActiveIdx] = useState(0);
  const [cellResults, setCellResults] = useState<boolean[][] | null>(null);
  const [overall, setOverall] = useState<'idle' | 'correct' | 'incorrect'>('idle');

  const activeCoord = editableCoords[activeIdx] ?? editableCoords[0]!;
  const allFilled = editableCoords.every(({ row, col }) => (grid[row]?.[col] ?? '').trim().length > 0);
  const isLastCell = activeIdx === editableCoords.length - 1;

  const updateActiveCell = (updater: (prev: string) => string) => {
    if (overall !== 'idle') return;
    setGrid((prev) =>
      prev.map((rowArr, r) =>
        r === activeCoord.row
          ? rowArr.map((val, c) => (c === activeCoord.col ? updater(val) : val))
          : rowArr
      )
    );
  };

  const handleSubmitOrNext = () => {
    if (overall !== 'idle') return;
    if (!isLastCell && !allFilled) {
      setActiveIdx((i) => Math.min(i + 1, editableCoords.length - 1));
      return;
    }
    if (!allFilled) {
      const nextEmpty = editableCoords.findIndex(
        ({ row, col }) => !(grid[row]?.[col] ?? '').trim()
      );
      if (nextEmpty >= 0) setActiveIdx(nextEmpty);
      return;
    }
    const evaluation = evaluateVectorMatrixFill(payload, grid);
    setCellResults(evaluation.cellResults);
    setOverall(evaluation.correct ? 'correct' : 'incorrect');
    onComplete({ correct: evaluation.correct });
  };

  return (
    <View className="gap-4">
      <View className="items-center rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="mb-3 text-xs font-semibold text-slate-400">
          {isSingle && payload.targetCell
            ? `Completa la entrada objetivo (${payload.targetCell.row + 1}, ${payload.targetCell.col + 1})`
            : `Toca cada celda (${payload.rows}×${payload.cols}) y usa el teclado`}
        </Text>

        <View className="flex-row items-center gap-2">
          <View className="w-2.5 self-stretch rounded-l-md border-l-2 border-t-2 border-b-2 border-slate-500" />
          <View className="gap-2 py-1">
            {Array.from({ length: payload.rows }, (_, r) => (
              <View key={r} className="flex-row gap-2">
                {Array.from({ length: payload.cols }, (__, c) => {
                  const isTarget = !isSingle || (payload.targetCell?.row === r && payload.targetCell?.col === c);
                  const isActive =
                    overall === 'idle' &&
                    isTarget &&
                    activeCoord.row === r &&
                    activeCoord.col === c;
                  const cellOk = cellResults?.[r]?.[c];

                  if (!isTarget) {
                    return (
                      <View
                        key={c}
                        className="h-12 w-16 items-center justify-center rounded-xl border border-slate-800/60 bg-slate-900/40"
                      >
                        <Text className="text-base text-slate-600">•</Text>
                      </View>
                    );
                  }

                  const borderClass =
                    overall !== 'idle'
                      ? cellOk
                        ? 'border-emerald-500 bg-emerald-500/15'
                        : 'border-rose-500 bg-rose-500/15'
                      : isActive
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-slate-700 bg-slate-950';

                  return (
                    <Pressable
                      key={c}
                      onPress={() => {
                        if (overall !== 'idle') return;
                        const foundIdx = editableCoords.findIndex(
                          (coord) => coord.row === r && coord.col === c
                        );
                        if (foundIdx >= 0) setActiveIdx(foundIdx);
                      }}
                      className={`h-12 min-w-[68px] items-center justify-center rounded-xl border px-2 ${borderClass}`}
                    >
                      <Text className="font-mono text-lg font-bold text-slate-100">
                        {grid[r]?.[c] || '?'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
          <View className="w-2.5 self-stretch rounded-r-md border-r-2 border-t-2 border-b-2 border-slate-500" />
        </View>
      </View>

      {overall === 'idle' ? (
        <MathKeyboard
          onInsert={(tok) => updateActiveCell((prev) => prev + tok)}
          onBackspace={() => updateActiveCell((prev) => prev.slice(0, -1))}
          onClear={() => updateActiveCell(() => '')}
          onSubmit={handleSubmitOrNext}
          submitLabel={allFilled ? 'Verificar matriz' : isLastCell ? 'Ir a celda vacía' : 'Siguiente celda'}
          disabled={isSingle && !(grid[activeCoord.row]?.[activeCoord.col] ?? '').trim()}
        />
      ) : (
        <View
          className={`rounded-2xl border p-4 ${
            overall === 'correct'
              ? 'border-emerald-500/50 bg-emerald-500/10'
              : 'border-rose-500/50 bg-rose-500/10'
          }`}
        >
          <Text
            className={`text-sm font-bold ${
              overall === 'correct' ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {overall === 'correct'
              ? '¡Excelente! Todas las entradas coinciden.'
              : 'Hay errores en una o más entradas. Revisa el desarrollo.'}
          </Text>

          {overall === 'incorrect' ? (
            <Text className="mt-2 font-mono text-xs text-slate-300">
              Esperado:{' '}
              {payload.expectedGrid.map((row) => `[${row.join(', ')}]`).join(' ')}
            </Text>
          ) : null}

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
