import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import {
  getRoadmapData,
  getUnresolvedErrorVault,
  type RoadmapLevelItem,
} from '../../src/db/client';
import type { ErrorVaultEntry } from '../../src/progression/progressionEngine';

export default function RepasoScreen() {
  const router = useRouter();
  const { db, dataVersion } = useVectorDB();
  const [errors, setErrors] = useState<ErrorVaultEntry[]>([]);
  const [unlockedLevels, setUnlockedLevels] = useState<RoadmapLevelItem[]>([]);

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      const [vault, roadmap] = await Promise.all([
        getUnresolvedErrorVault(db),
        getRoadmapData(db),
      ]);
      if (!active) return;
      setErrors(vault);
      setUnlockedLevels(roadmap.filter((r) => r.mastery.status !== 'locked'));
    })();
    return () => {
      active = false;
    };
  }, [db, dataVersion]);

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-5">
      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-slate-100">Bóveda de Errores</Text>
          <View className="rounded-full bg-rose-500/15 px-2.5 py-1">
            <Text className="text-xs font-bold text-rose-300">{errors.length} pendientes</Text>
          </View>
        </View>

        {errors.length === 0 ? (
          <Text className="mt-3 text-sm leading-5 text-slate-400">
            Tu bóveda está limpia. Los ejercicios donde marques “No me salió” o falles en exámenes
            aparecerán aquí automáticamente para repaso espaciado.
          </Text>
        ) : (
          <View className="mt-3 gap-2">
            {errors.map((entry) => (
              <Pressable
                key={entry.id}
                onPress={() =>
                  router.push({
                    pathname: '/solve',
                    params: {
                      exerciseId: entry.exerciseId,
                      levelId: String(entry.levelId),
                      subtopicId: entry.subtopicId,
                      mode: 'practice',
                    },
                  })
                }
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3"
              >
                <Text className="text-sm font-bold text-slate-100">
                  Nivel {entry.levelId} · {entry.subtopicId}
                </Text>
                <Text className="mt-0.5 text-xs text-rose-200">
                  Fallos acumulados: {entry.timesFailed} · Fuente: {entry.source}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View className="gap-3">
        <Text className="text-sm font-bold text-slate-200">Niveles desbloqueados para repaso</Text>
        {unlockedLevels.map((lvl) => (
          <View
            key={lvl.curriculum.id}
            className="rounded-2xl border border-slate-800 bg-surface p-4"
          >
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1">
                <Text className="text-xs font-semibold text-accent">
                  Nivel {lvl.curriculum.level}
                </Text>
                <Text className="mt-0.5 text-base font-bold text-slate-100">
                  {lvl.curriculum.title}
                </Text>
              </View>
            </View>

            <View className="mt-3 flex-row gap-2">
              {lvl.hasNotes ? (
                <Pressable
                  onPress={() => router.push(`/notes/${lvl.curriculum.level}`)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2"
                >
                  <Text className="text-xs font-semibold text-slate-100">📖 Apuntes</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/solve',
                    params: {
                      mode: 'practice',
                      levelId: String(lvl.curriculum.level),
                      difficulty: 'agile',
                    },
                  })
                }
                className="rounded-xl bg-accentDeep px-3.5 py-2"
              >
                <Text className="text-xs font-bold text-white">Practicar</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
