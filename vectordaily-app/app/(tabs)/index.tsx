import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import {
  getCachedExercisesForLevel,
  getRoadmapData,
  getTodayActivity,
  getUserState,
  type RoadmapLevelItem,
  type TodayActivityRecord,
  type UserStateRecord,
} from '../../src/db/client';
import type { Difficulty } from '../../src/types/content';
import { DIFFICULTY_REWARDS } from '../../src/progression/progressionEngine';
import {
  buildDailyChallengeExercise,
  type SessionExerciseSelection,
} from '../../src/engine/sessionEngine';
import { MathView } from '../../src/components/math/MathView';

const INTENSITY_OPTIONS: Array<{
  key: Difficulty;
  label: string;
  desc: string;
  accent: string;
}> = [
  { key: 'agile', label: 'Ágil', desc: 'Mental · 1–3 min', accent: 'border-sky-500/60 bg-sky-500/10' },
  {
    key: 'notebook',
    label: 'Cuaderno',
    desc: 'Papel y lápiz · 5–12 min',
    accent: 'border-amber-500/60 bg-amber-500/10',
  },
  {
    key: 'deep',
    label: 'Profundo',
    desc: 'Análisis largo · 15–25 min',
    accent: 'border-violet-500/60 bg-violet-500/10',
  },
];

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function HoyScreen() {
  const router = useRouter();
  const { db, dataVersion } = useVectorDB();
  const [user, setUser] = useState<UserStateRecord | null>(null);
  const [roadmap, setRoadmap] = useState<RoadmapLevelItem[]>([]);
  const [selectedLevelId, setSelectedLevelId] = useState<number>(0);
  const [todayActivity, setTodayActivity] = useState<TodayActivityRecord | null>(null);
  const [dailySelection, setDailySelection] = useState<SessionExerciseSelection | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('agile');
  const [initializedLevel, setInitializedLevel] = useState(false);

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      const todayIso = getTodayIsoDate();
      const [u, road, activity] = await Promise.all([
        getUserState(db),
        getRoadmapData(db),
        getTodayActivity(db, todayIso),
      ]);
      const targetLevel = initializedLevel ? selectedLevelId : u.currentLevel;
      const levelEntry = road.find((r) => r.curriculum.level === targetLevel) ?? road[0];
      const exercises = await getCachedExercisesForLevel(db, levelEntry.curriculum.level);
      const daily = buildDailyChallengeExercise({
        dateIso: todayIso,
        levelId: levelEntry.curriculum.level,
        difficulty,
        cachedExercises: exercises,
        curriculumLevel: levelEntry.curriculum,
      });

      if (!active) return;
      setUser(u);
      setRoadmap(road);
      setTodayActivity(activity);
      setDailySelection(daily);
      if (!initializedLevel) {
        setSelectedLevelId(u.currentLevel);
        setInitializedLevel(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [db, dataVersion, difficulty, selectedLevelId, initializedLevel]);

  const activeLevelItem =
    roadmap.find((r) => r.curriculum.level === selectedLevelId) ?? roadmap[0];
  const unlockedLevels = roadmap.filter((r) => r.mastery.status !== 'locked');
  const practiceLevels =
    unlockedLevels.length >= 2
      ? unlockedLevels
      : roadmap.filter((r) => r.curriculum.level <= 3);

  const pd = activeLevelItem?.mastery.masteryPoints ?? 0;
  const targetPd = activeLevelItem?.mastery.targetMasteryPoints ?? 100;
  const pct = Math.min(100, Math.round((pd / targetPd) * 100));
  const coveredCount = activeLevelItem?.ascension.coveredSubtopics.length ?? 0;
  const totalSubtopics = activeLevelItem?.curriculum.subtopics.length ?? 4;

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-5">
      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-xs font-semibold uppercase tracking-wider text-accent">
              Nivel {activeLevelItem?.curriculum.level ?? 0} ·{' '}
              {activeLevelItem?.mastery.status === 'locked' ? 'Vista previa' : 'En progreso'}
            </Text>
            <Text className="mt-1 text-xl font-bold text-slate-100">
              {activeLevelItem?.curriculum.title ?? 'Cimientos Algebraicos'}
            </Text>
          </View>
          <View className="items-end gap-1">
            <View className="rounded-full bg-amber-500/15 px-3 py-1">
              <Text className="text-xs font-bold text-amber-400">🔥 {user?.streak ?? 0} días</Text>
            </View>
            <Text className="text-xs font-semibold text-slate-400">{user?.xp ?? 0} XP</Text>
          </View>
        </View>

        <View className="mt-3">
          <View className="mb-1 flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-slate-300">
              {pd} / {targetPd} PD · {coveredCount}/{totalSubtopics} sub-temas (C)
            </Text>
            {todayActivity?.dailyCompleted ? (
              <Text className="text-[11px] font-bold text-emerald-300">✓ Hoy completado</Text>
            ) : (
              <Text className="text-[11px] text-slate-400">{pct}%</Text>
            )}
          </View>
          <View className="h-2 overflow-hidden rounded-full bg-slate-800">
            <View className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </View>
        </View>
      </View>

      <View>
        <Text className="mb-2 text-sm font-bold text-slate-200">Elige tu intensidad</Text>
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

      <View className="rounded-2xl border border-emerald-500/35 bg-surface p-4">
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Reto Diario
          </Text>
          {dailySelection ? (
            <Text className="text-[11px] font-semibold text-slate-400">
              {dailySelection.source === 'parametric' ? 'Paramétrico ∞' : 'GitHub'} ·{' '}
              {dailySelection.exercise.type}
            </Text>
          ) : null}
        </View>

        <Text className="mb-3 text-lg font-bold text-slate-100">
          {dailySelection?.exercise.title ?? 'Cargando reto…'}
        </Text>

        <View className="rounded-xl border border-slate-800 bg-slate-950/60 px-2 py-2">
          <MathView
            latex={dailySelection?.exercise.statementLatex ?? '-3^2 + \\frac{4(2 - 5)}{-3} + (-2)^3'}
            fontSize={16}
            minHeight={56}
          />
        </View>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/solve',
              params: {
                mode: 'daily',
                levelId: String(activeLevelItem?.curriculum.level ?? 0),
                difficulty,
              },
            })
          }
          className="mt-4 items-center rounded-xl bg-emerald-600 py-3.5 active:opacity-90"
        >
          <Text className="text-sm font-bold text-white">
            {todayActivity?.dailyCompleted ? 'Repetir Reto Diario' : 'Resolver Reto Diario'}
          </Text>
        </Pressable>
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-sky-300">
          Práctica Libre
        </Text>
        <Text className="mt-1 text-base font-bold text-slate-100">
          Sesión continua con motor paramétrico ∞
        </Text>
        <Text className="mt-1 text-xs leading-5 text-slate-400">
          Prioriza sub-temas pendientes (Opción C) y genera ejercicios Ágiles infinitos para los
          Niveles 0 al 3.
        </Text>

        <View className="mt-3 flex-row flex-wrap gap-2">
          {practiceLevels.map((lvl) => {
            const selected = lvl.curriculum.level === selectedLevelId;
            return (
              <Pressable
                key={lvl.curriculum.level}
                onPress={() => setSelectedLevelId(lvl.curriculum.level)}
                className={`rounded-full border px-3 py-1.5 ${
                  selected
                    ? 'border-sky-400 bg-sky-500/20'
                    : 'border-slate-700 bg-slate-900'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    selected ? 'text-sky-300' : 'text-slate-400'
                  }`}
                >
                  Nivel {lvl.curriculum.level}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/solve',
              params: {
                mode: 'practice',
                levelId: String(selectedLevelId),
                difficulty,
              },
            })
          }
          className="mt-4 items-center rounded-xl bg-accentDeep py-3.5 active:opacity-90"
        >
          <Text className="text-sm font-bold text-white">Iniciar Práctica Libre</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
