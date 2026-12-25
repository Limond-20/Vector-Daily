import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import {
  getCachedCurriculum,
  getCachedNoteForLevel,
  getCachedNoteLevels,
} from '../../src/db/client';
import type { CurriculumLevel } from '../../src/types/content';
import { MarkdownMathView } from '../../src/components/math/MarkdownMathView';

export default function NotesScreen() {
  const router = useRouter();
  const { level } = useLocalSearchParams<{ level?: string }>();
  const levelNum = Number(level ?? 0);
  const { db, dataVersion } = useVectorDB();
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [levelInfo, setLevelInfo] = useState<CurriculumLevel | null>(null);
  const [noteLevels, setNoteLevels] = useState<number[]>([]);

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      const [note, curriculum, availableLevels] = await Promise.all([
        getCachedNoteForLevel(db, levelNum),
        getCachedCurriculum(db),
        getCachedNoteLevels(db),
      ]);
      if (!active) return;
      setMarkdown(note?.markdown ?? null);
      setUpdatedAt(note?.updatedAt ?? null);
      setLevelInfo(curriculum.levels.find((l) => l.level === levelNum) ?? null);
      setNoteLevels(availableLevels);
    })();
    return () => {
      active = false;
    };
  }, [db, levelNum, dataVersion]);

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-12 gap-4">
      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-accent">
          Apuntes Offline · Nivel {levelNum}
        </Text>
        <Text className="mt-1 text-xl font-bold text-slate-100">
          {levelInfo ? `Nivel ${levelInfo.level} — ${levelInfo.title}` : `Nivel ${levelNum}`}
        </Text>
        {levelInfo?.aiRelevance ? (
          <Text className="mt-1.5 text-xs leading-5 text-slate-400">
            {levelInfo.aiRelevance}
          </Text>
        ) : null}
        {updatedAt ? (
          <Text className="mt-2 text-[11px] text-slate-500">
            Sincronizado: {updatedAt.slice(0, 10)}
          </Text>
        ) : null}

        {noteLevels.length > 1 ? (
          <View className="mt-3 flex-row flex-wrap gap-2">
            {noteLevels.map((lvl) => {
              const active = lvl === levelNum;
              return (
                <Pressable
                  key={lvl}
                  onPress={() => router.replace(`/notes/${lvl}`)}
                  className={`rounded-full border px-3 py-1 ${
                    active ? 'border-sky-400 bg-sky-500/20' : 'border-slate-700 bg-slate-900'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-sky-300' : 'text-slate-400'
                    }`}
                  >
                    Nivel {lvl}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {markdown ? (
        <View className="rounded-2xl border border-slate-800 bg-surface p-3">
          <MarkdownMathView markdown={markdown} />
        </View>
      ) : (
        <View className="rounded-2xl border border-slate-800 bg-surface p-4">
          <Text className="text-sm text-slate-400">
            Aún no hay apuntes descargados para el Nivel {levelNum}.
          </Text>
        </View>
      )}

      <Pressable
        onPress={() =>
          router.push({
            pathname: '/solve',
            params: { mode: 'practice', levelId: String(levelNum), difficulty: 'agile' },
          })
        }
        className="items-center rounded-xl bg-accentDeep py-3.5"
      >
        <Text className="text-sm font-bold text-white">Practicar Nivel {levelNum}</Text>
      </Pressable>
    </ScrollView>
  );
}
