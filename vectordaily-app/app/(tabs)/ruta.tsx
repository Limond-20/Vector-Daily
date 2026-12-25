import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import { getRoadmapData, type RoadmapLevelItem } from '../../src/db/client';
import { getTotalSolvedForSubtopic, subtopicKey } from '../../src/progression/progressionEngine';

const STATUS_BADGE: Record<string, { label: string; className: string; textClass: string }> = {
  in_progress: { label: 'En progreso', className: 'bg-sky-500/20', textClass: 'text-sky-300' },
  completed: { label: '🏅 Completado', className: 'bg-emerald-500/20', textClass: 'text-emerald-300' },
  skipped: { label: '⚡ Aprobado por Salto', className: 'bg-amber-500/20', textClass: 'text-amber-300' },
  locked: { label: 'Bloqueado', className: 'bg-slate-800', textClass: 'text-slate-400' },
};

export default function RutaScreen() {
  const router = useRouter();
  const { db, dataVersion } = useVectorDB();
  const [items, setItems] = useState<RoadmapLevelItem[]>([]);

  useEffect(() => {
    if (!db) return;
    let active = true;
    getRoadmapData(db).then((data) => {
      if (active) setItems(data);
    });
    return () => {
      active = false;
    };
  }, [db, dataVersion]);

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-4">
      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-base font-bold text-slate-100">Progresión A + C + B</Text>
        <Text className="mt-1 text-xs leading-5 text-slate-400">
          Acumula 100 PD (A) y cubre todos los sub-temas (C) para desbloquear el Examen de Ascenso,
          o toma el Examen de Salto (B) desde 0 PD. Toca cualquier sub-tema para practicarlo.
        </Text>
      </View>

      {items.map((item) => {
        const badge = STATUS_BADGE[item.mastery.status] ?? STATUS_BADGE.locked;
        const pct = Math.min(
          100,
          Math.round((item.mastery.masteryPoints / item.mastery.targetMasteryPoints) * 100)
        );
        const isCurrent = item.mastery.status === 'in_progress';
        const isUnlocked = item.mastery.status !== 'locked';
        const missingPd = Math.max(0, item.ascension.targetMasteryPoints - item.ascension.masteryPoints);

        return (
          <View
            key={item.curriculum.id}
            className={`rounded-2xl border p-4 ${
              isCurrent ? 'border-sky-500/60 bg-surface' : 'border-slate-800 bg-surface/80'
            }`}
          >
            <View className="flex-row items-start justify-between gap-2">
              <View className="flex-1">
                <Text className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Nivel {item.curriculum.level}
                </Text>
                <Text className="mt-0.5 text-lg font-bold text-slate-100">
                  {item.curriculum.title}
                </Text>
              </View>
              <View className={`rounded-full px-2.5 py-1 ${badge.className}`}>
                <Text className={`text-[11px] font-bold ${badge.textClass}`}>{badge.label}</Text>
              </View>
            </View>

            <Text className="mt-2 text-xs leading-5 text-slate-400">
              {item.curriculum.aiRelevance}
            </Text>

            <View className="mt-3">
              <View className="mb-1 flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-slate-300">
                  Dominio: {item.mastery.masteryPoints} / {item.mastery.targetMasteryPoints} PD
                </Text>
                <Text className="text-xs text-slate-400">{pct}%</Text>
              </View>
              <View className="h-2 overflow-hidden rounded-full bg-slate-800">
                <View className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
              </View>
            </View>

            <View className="mt-3 flex-row flex-wrap gap-2">
              {item.curriculum.subtopics.map((st) => {
                const solved = getTotalSolvedForSubtopic(
                  item.subtopicProgress[subtopicKey(item.curriculum.level, st.id)]
                );
                const covered = solved >= 1;
                const chipClass = covered
                  ? 'border-emerald-500/50 bg-emerald-500/15'
                  : 'border-slate-700 bg-slate-900';

                if (!isUnlocked) {
                  return (
                    <View key={st.id} className={`rounded-full border px-2.5 py-1 ${chipClass}`}>
                      <Text
                        className={`text-[11px] font-semibold ${
                          covered ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        {covered ? '✓ ' : '○ '}
                        {st.title}
                      </Text>
                    </View>
                  );
                }

                return (
                  <Pressable
                    key={st.id}
                    onPress={() =>
                      router.push({
                        pathname: '/solve',
                        params: {
                          mode: 'practice',
                          levelId: String(item.curriculum.level),
                          subtopicId: st.id,
                          difficulty: 'agile',
                        },
                      })
                    }
                    className={`rounded-full border px-2.5 py-1 active:opacity-80 ${chipClass}`}
                  >
                    <Text
                      className={`text-[11px] font-semibold ${
                        covered ? 'text-emerald-300' : 'text-slate-300'
                      }`}
                    >
                      {covered ? '✓ ' : '○ '}
                      {st.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="mt-4 flex-row flex-wrap gap-2">
              {isUnlocked ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/solve',
                      params: {
                        mode: 'practice',
                        levelId: String(item.curriculum.level),
                        difficulty: 'agile',
                      },
                    })
                  }
                  className="rounded-xl bg-accentDeep px-3 py-2"
                >
                  <Text className="text-xs font-bold text-white">
                    {isCurrent ? 'Practicar' : '↺ Repasar nivel'}
                  </Text>
                </Pressable>
              ) : null}

              {item.hasNotes ? (
                <Pressable
                  onPress={() => router.push(`/notes/${item.curriculum.level}`)}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2"
                >
                  <Text className="text-xs font-semibold text-slate-200">📖 Apuntes</Text>
                </Pressable>
              ) : null}

              {isCurrent ? (
                <>
                  <Pressable
                    disabled={!item.ascension.eligible}
                    onPress={() =>
                      router.push({
                        pathname: '/exam',
                        params: {
                          levelId: String(item.curriculum.level),
                          examType: 'ascension',
                        },
                      })
                    }
                    className={`rounded-xl px-3 py-2 ${
                      item.ascension.eligible ? 'bg-emerald-600' : 'bg-slate-800/90'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        item.ascension.eligible ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {item.ascension.eligible
                        ? '🏆 Examen de Ascenso'
                        : item.ascension.remediationRequired
                          ? 'Ascenso (1 refuerzo)'
                          : missingPd > 0
                            ? `Ascenso (faltan ${missingPd} PD)`
                            : `Ascenso (${item.ascension.coveredSubtopics.length}/${item.curriculum.subtopics.length} sub-temas)`}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!item.skip.eligible}
                    onPress={() =>
                      router.push({
                        pathname: '/exam',
                        params: {
                          levelId: String(item.curriculum.level),
                          examType: 'skip',
                        },
                      })
                    }
                    className={`rounded-xl px-3 py-2 ${
                      item.skip.eligible ? 'bg-amber-600' : 'bg-slate-800/90'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        item.skip.eligible ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {item.skip.eligible
                        ? '⚡ Examen de Salto'
                        : `Salto (${item.skip.practiceRemaining} ej.)`}
                    </Text>
                  </Pressable>
                </>
              ) : null}
            </View>

            <View className="mt-2.5">
              <Text className="text-[11px] text-slate-500">
                {item.exerciseCount > 0
                  ? `${item.exerciseCount} ejercicios curados offline`
                  : item.curriculum.level <= 3
                    ? 'Motor paramétrico Ágil ∞ disponible'
                    : 'Próximamente vía GitHub'}
              </Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
