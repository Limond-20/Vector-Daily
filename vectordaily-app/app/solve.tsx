import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useVectorDB } from '../src/db/DatabaseProvider';
import { getCachedExerciseById, getCachedExercisesForLevel } from '../src/db/client';
import type { BaseExercise } from '../src/types/content';
import { MathView } from '../src/components/math/MathView';

export default function SolveScreen() {
  const { exerciseId, levelId } = useLocalSearchParams<{ exerciseId?: string; levelId?: string }>();
  const { db } = useVectorDB();
  const [exercise, setExercise] = useState<BaseExercise | null>(null);

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      if (exerciseId) {
        const found = await getCachedExerciseById(db, exerciseId);
        if (active && found) {
          setExercise(found);
          return;
        }
      }
      const list = await getCachedExercisesForLevel(db, Number(levelId ?? 0));
      if (active) setExercise(list[0] ?? null);
    })();
    return () => {
      active = false;
    };
  }, [db, exerciseId, levelId]);

  if (!exercise) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas p-6">
        <Text className="text-sm text-slate-400">No se encontró un ejercicio offline.</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-4">
      <View className="flex-row items-center justify-between">
        <View className="rounded-full bg-sky-500/20 px-3 py-1">
          <Text className="text-xs font-bold text-sky-300">
            Nivel {exercise.level} · {exercise.subtopicId}
          </Text>
        </View>
        <Text className="text-xs font-semibold text-slate-400">{exercise.difficulty}</Text>
      </View>

      <Text className="text-2xl font-bold text-slate-100">{exercise.title}</Text>

      <View className="rounded-2xl border border-slate-800 bg-surface p-3">
        <MathView latex={exercise.statementLatex} fontSize={18} minHeight={70} />
      </View>

      <View className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
        <Text className="text-xs font-bold text-sky-300">¿Dónde se usa esto en IA?</Text>
        <Text className="mt-1 text-sm leading-5 text-slate-200">{exercise.aiContext}</Text>
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-sm font-bold text-amber-300">
          Renderizador interactivo ({exercise.type})
        </Text>
        <Text className="mt-1 text-xs leading-5 text-slate-400">
          Este ejercicio ya está cargado y validado desde SQLite. Los controles interactivos de los
          8 formatos y el teclado matemático se añadirán en la Fase 2 y Fase 3.
        </Text>
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="mb-2 text-sm font-bold text-slate-200">Pistas ({exercise.hintsLatex.length})</Text>
        {exercise.hintsLatex.map((hint, idx) => (
          <Text key={idx} className="mb-1.5 text-xs leading-5 text-slate-300">
            {idx + 1}. {hint}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}
