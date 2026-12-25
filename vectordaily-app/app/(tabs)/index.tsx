import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import {
  getCachedCurriculum,
  getCachedExercisesForLevel,
  getUserState,
  type UserStateRecord,
} from '../../src/db/client';
import type { BaseExercise, CurriculumLevel, Difficulty } from '../../src/types/content';
import { DIFFICULTY_REWARDS } from '../../src/progression/progressionEngine';
import { MathView } from '../../src/components/math/MathView';

const INTENSITY_OPTIONS: Array<{
  key: Difficulty;
  label: string;
  desc: string;
  accent: string;
}> = [
  { key: 'agile', label: 'Ágil', desc: 'Mental · 1–3 min', accent: 'border-sky-500/60 bg-sky-500/10' },
  { key: 'notebook', label: 'Cuaderno', desc: 'Papel y lápiz · 5–12 min', accent: 'border-amber-500/60 bg-amber-500/10' },
  { key: 'deep', label: 'Profundo', desc: 'Análisis largo · 15–25 min', accent: 'border-violet-500/60 bg-violet-500/10' },
];

export default function HoyScreen() {
  const router = useRouter();
  const { db, dataVersion } = useVectorDB();
  const [user, setUser] = useState<UserStateRecord | null>(null);
  const [levelInfo, setLevelInfo] = useState<CurriculumLevel | null>(null);
  const [featured, setFeatured] = useState<BaseExercise | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('agile');

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      const [u, curriculum] = await Promise.all([getUserState(db), getCachedCurriculum(db)]);
      const lvl = curriculum.levels.find((l) => l.level === u.currentLevel) ?? curriculum.levels[0];
      const exercises = await getCachedExercisesForLevel(db, lvl.level);
      if (!active) return;
      setUser(u);
      setLevelInfo(lvl);
      setFeatured(exercises.find((e) => e.difficulty === difficulty) ?? exercises[0] ?? null);
    })();
    return () => {
      active = false;
    };
  }, [db, dataVersion, difficulty]);

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-5">
      <View className="flex-row items-center justify-between rounded-2xl border border-slate-800 bg-surface p-4">
        <View className="flex-1 pr-3">
          <Text className="text-xs font-semibold uppercase tracking-wider text-accent">
            Nivel {levelInfo?.level ?? 0} · En progreso
          </Text>
          <Text className="mt-1 text-xl font-bold text-slate-100">
            {levelInfo?.title ?? 'Cimientos Algebraicos'}
          </Text>
        </View>
        <View className="items-end gap-1">
          <View className="rounded-full bg-amber-500/15 px-3 py-1">
            <Text className="text-xs font-bold text-amber-400">🔥 {user?.streak ?? 0} días</Text>
          </View>
          <Text className="text-xs font-semibold text-slate-400">{user?.xp ?? 0} XP</Text>
        </View>
      </View>

      <View>
        <Text className="mb-2 text-sm font-bold text-slate-200">Elige tu intensidad de hoy</Text>
        <View className="gap-2.5">
          {INTENSITY_OPTIONS.map((opt) => {
            const active = difficulty === opt.key;
            const reward = DIFFICULTY_REWARDS[opt.key];
            return (
              <Pressable
                key={opt.key}
                onPress={() => setDifficulty(opt.key)}
                className={`flex-row items-center justify-between rounded-2xl border p-3.5 ${
                  active ? opt.accent : 'border-slate-800 bg-surface'
                }`}
              >
                <View>
                  <Text className="text-base font-bold text-slate-100">{opt.label}</Text>
                  <Text className="mt-0.5 text-xs text-slate-400">{opt.desc}</Text>
                </View>
                <View className="rounded-lg bg-slate-900/70 px-2.5 py-1">
                  <Text className="text-xs font-bold text-accent">+{reward.pd} PD</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Reto Diario (KaTeX offline)
          </Text>
          {featured ? (
            <Text className="text-[11px] font-semibold text-slate-400">{featured.type}</Text>
          ) : null}
        </View>

        <Text className="mb-3 text-lg font-bold text-slate-100">
          {featured?.title ?? 'Vista previa matemática'}
        </Text>

        <View className="rounded-xl border border-slate-800 bg-slate-950/60 px-2 py-2">
          <MathView
            latex={featured?.statementLatex ?? '-3^2 + \\frac{4(2 - 5)}{-3} + (-2)^3'}
            fontSize={16}
            minHeight={56}
          />
        </View>

        {featured?.aiContext ? (
          <View className="mt-3 rounded-xl bg-sky-500/10 p-3">
            <Text className="text-xs font-bold text-sky-300">¿Dónde se usa esto en IA?</Text>
            <Text className="mt-1 text-xs leading-5 text-slate-300">{featured.aiContext}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/solve',
              params: {
                exerciseId: featured?.id ?? '',
                levelId: String(levelInfo?.level ?? 0),
                difficulty,
              },
            })
          }
          className="mt-4 items-center rounded-xl bg-accentDeep py-3.5"
        >
          <Text className="text-sm font-bold text-white">Abrir ejercicio</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
