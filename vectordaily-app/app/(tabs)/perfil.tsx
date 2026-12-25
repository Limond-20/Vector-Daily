import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import { getUserState, type UserStateRecord } from '../../src/db/client';
import { DEFAULT_CONTENT_BASE_URL } from '../../src/sync/GitHubSyncService';

export default function PerfilScreen() {
  const { db, dataVersion, lastSync, runSync } = useVectorDB();
  const [user, setUser] = useState<UserStateRecord | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!db) return;
    let active = true;
    getUserState(db).then((u) => {
      if (active) setUser(u);
    });
    return () => {
      active = false;
    };
  }, [db, dataVersion]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await runSync(false);
    } finally {
      setSyncing(false);
    }
  };

  const renderSyncMessage = () => {
    if (!lastSync) return 'Aún no se ha verificado en esta sesión.';
    if (lastSync.status === 'up_to_date') {
      return `Al día (versión ${lastSync.version}).`;
    }
    if (lastSync.status === 'updated') {
      return `Actualizado a ${lastSync.version} (${lastSync.exercisesSynced} ej., ${lastSync.notesSynced} apuntes).`;
    }
    if (lastSync.status === 'invalid') {
      return `Contenido remoto rechazado por Zod (${lastSync.errors.length} errores). Estado local protegido.`;
    }
    return `Modo offline activo: ${lastSync.message}`;
  };

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-10 gap-5">
      <View className="gap-3">
        <View className="flex-row gap-3">
          <View className="flex-1 rounded-2xl border border-slate-800 bg-surface p-4">
            <Text className="text-xs font-semibold text-slate-400">XP Total</Text>
            <Text className="mt-1 text-2xl font-bold text-accent">{user?.xp ?? 0}</Text>
          </View>
          <View className="flex-1 rounded-2xl border border-slate-800 bg-surface p-4">
            <Text className="text-xs font-semibold text-slate-400">Racha actual</Text>
            <Text className="mt-1 text-2xl font-bold text-amber-400">🔥 {user?.streak ?? 0}</Text>
          </View>
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1 rounded-2xl border border-slate-800 bg-surface p-4">
            <Text className="text-xs font-semibold text-slate-400">Mejor racha</Text>
            <Text className="mt-1 text-xl font-bold text-slate-100">{user?.bestStreak ?? 0} días</Text>
          </View>
          <View className="flex-1 rounded-2xl border border-slate-800 bg-surface p-4">
            <Text className="text-xs font-semibold text-slate-400">Congeladores</Text>
            <Text className="mt-1 text-xl font-bold text-sky-300">❄ {user?.freezes ?? 0}</Text>
          </View>
        </View>
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-base font-bold text-slate-100">Sincronización con GitHub</Text>
        <Text className="mt-1 text-xs text-slate-400">
          Versión local SQLite:{' '}
          <Text className="font-bold text-slate-200">{user?.contentVersion ?? '—'}</Text>
        </Text>
        <Text className="mt-1 text-[11px] text-slate-500" numberOfLines={2}>
          {DEFAULT_CONTENT_BASE_URL}
        </Text>

        <View className="mt-3 rounded-xl bg-slate-900 p-3">
          <Text className="text-xs leading-5 text-slate-300">{renderSyncMessage()}</Text>
        </View>

        <Pressable
          onPress={handleSync}
          disabled={syncing}
          className="mt-4 flex-row items-center justify-center rounded-xl bg-accentDeep py-3.5"
        >
          {syncing ? <ActivityIndicator size="small" color="#FFFFFF" className="mr-2" /> : null}
          <Text className="text-sm font-bold text-white">
            {syncing ? 'Sincronizando…' : 'Sincronizar contenido desde GitHub'}
          </Text>
        </Pressable>
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4">
        <Text className="text-sm font-bold text-slate-200">Recordatorio diario</Text>
        <Text className="mt-1 text-xs text-slate-400">
          Hora configurada: {user?.dailyReminderTime ?? '20:00'} (notificaciones locales en Fase 4)
        </Text>
      </View>
    </ScrollView>
  );
}
