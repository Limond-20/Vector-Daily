import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import { getCachedNoteForLevel } from '../../src/db/client';

export default function NotesScreen() {
  const { level } = useLocalSearchParams<{ level?: string }>();
  const levelNum = Number(level ?? 0);
  const { db, dataVersion } = useVectorDB();
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    let active = true;
    getCachedNoteForLevel(db, levelNum).then((note) => {
      if (!active) return;
      setMarkdown(note?.markdown ?? null);
      setUpdatedAt(note?.updatedAt ?? null);
    });
    return () => {
      active = false;
    };
  }, [db, levelNum, dataVersion]);

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-4">
      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-xs font-bold uppercase tracking-wider text-accent">
          Apuntes Offline · Nivel {levelNum}
        </Text>
        {updatedAt ? (
          <Text className="mt-1 text-[11px] text-slate-500">Actualizado: {updatedAt}</Text>
        ) : null}
      </View>

      {markdown ? (
        <View className="rounded-2xl border border-slate-800 bg-surface p-4">
          <Text className="font-mono text-xs leading-6 text-slate-200">{markdown}</Text>
          <Text className="mt-4 text-[11px] italic text-slate-500">
            El renderizado enriquecido de bloques Markdown + KaTeX se completará en la Fase 3.
          </Text>
        </View>
      ) : (
        <View className="rounded-2xl border border-slate-800 bg-surface p-4">
          <Text className="text-sm text-slate-400">
            Aún no hay apuntes descargados para el Nivel {levelNum}.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}
