import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useVectorDB } from '../../src/db/DatabaseProvider';
import {
  exportProgressBackup,
  getRoadmapData,
  getUserState,
  importProgressBackup,
  updateDailyReminderTime,
  type RoadmapLevelItem,
  type UserStateRecord,
} from '../../src/db/client';
import { DEFAULT_CONTENT_BASE_URL } from '../../src/sync/GitHubSyncService';
import {
  cancelDailyReminders,
  scheduleDailyReminder,
} from '../../src/notifications/reminderService';

const REMINDER_PRESETS = ['08:00', '14:00', '20:00', '22:00'];

export default function PerfilScreen() {
  const { db, dataVersion, lastSync, runSync, refresh } = useVectorDB();
  const [user, setUser] = useState<UserStateRecord | null>(null);
  const [badges, setBadges] = useState<RoadmapLevelItem[]>([]);
  const [syncing, setSyncing] = useState(false);

  const [reminderInput, setReminderInput] = useState('20:00');
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);

  const [backupPreview, setBackupPreview] = useState<string | null>(null);
  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restoreInput, setRestoreInput] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    let active = true;
    (async () => {
      const [u, roadmap] = await Promise.all([getUserState(db), getRoadmapData(db)]);
      if (!active) return;
      setUser(u);
      setReminderInput(u.dailyReminderTime);
      setBadges(
        roadmap.filter((r) => r.mastery.status === 'completed' || r.mastery.status === 'skipped')
      );
    })();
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

  const handleSaveReminder = async (timeValue?: string) => {
    if (!db) return;
    const target = timeValue ?? reminderInput;
    const res = await scheduleDailyReminder(target);
    if (res.formattedTime) {
      await updateDailyReminderTime(db, res.formattedTime);
      setReminderInput(res.formattedTime);
      refresh();
    }
    setReminderStatus(res.message);
  };

  const handleCancelReminder = async () => {
    const msg = await cancelDailyReminders();
    setReminderStatus(msg);
  };

  const handleExportBackup = async () => {
    if (!db) return;
    const json = await exportProgressBackup(db);
    setBackupPreview(json);
    setBackupStatus('Respaldo JSON generado. Puedes copiarlo o compartirlo.');
    if (Platform.OS !== 'web') {
      Share.share({ title: 'VectorDaily Backup JSON', message: json }).catch(() => {});
    }
  };

  const handleImportBackup = async () => {
    if (!db || !restoreInput.trim()) return;
    const res = await importProgressBackup(db, restoreInput);
    if (res.ok) {
      setBackupStatus('✓ Progreso restaurado correctamente desde el JSON.');
      setShowRestoreBox(false);
      setRestoreInput('');
      refresh();
    } else {
      setBackupStatus(`✕ ${res.error}`);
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
    <ScrollView className="flex-1 bg-canvas" contentContainerClassName="p-4 pb-12 gap-5">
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
        <Text className="text-base font-bold text-slate-100">Insignias de Módulos</Text>
        {badges.length === 0 ? (
          <Text className="mt-2 text-xs leading-5 text-slate-400">
            Aprueba el Examen de Ascenso o el Examen de Salto de un nivel para ganar tu primera
            insignia.
          </Text>
        ) : (
          <View className="mt-3 flex-row flex-wrap gap-2">
            {badges.map((lvl) => (
              <View
                key={lvl.curriculum.id}
                className={`rounded-xl border px-3 py-2 ${
                  lvl.mastery.status === 'completed'
                    ? 'border-emerald-500/40 bg-emerald-500/15'
                    : 'border-amber-500/40 bg-amber-500/15'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    lvl.mastery.status === 'completed' ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {lvl.mastery.status === 'completed' ? '🏅' : '⚡'} Nivel {lvl.curriculum.level} ·{' '}
                  {lvl.curriculum.title}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View className="rounded-2xl border border-slate-800 bg-surface p-4 gap-3">
        <Text className="text-base font-bold text-slate-100">Recordatorio diario local</Text>
        <View className="flex-row flex-wrap gap-2">
          {REMINDER_PRESETS.map((preset) => (
            <Pressable
              key={preset}
              onPress={() => handleSaveReminder(preset)}
              className={`rounded-full border px-3 py-1.5 ${
                reminderInput === preset
                  ? 'border-sky-400 bg-sky-500/20'
                  : 'border-slate-700 bg-slate-900'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  reminderInput === preset ? 'text-sky-300' : 'text-slate-300'
                }`}
              >
                {preset}
              </Text>
            </Pressable>
          ))}
        </View>

        <View className="flex-row items-center gap-2">
          <TextInput
            value={reminderInput}
            onChangeText={setReminderInput}
            placeholder="HH:MM"
            placeholderTextColor="#475569"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm font-bold text-slate-100"
          />
          <Pressable
            onPress={() => handleSaveReminder()}
            className="rounded-xl bg-accentDeep px-4 py-2.5"
          >
            <Text className="text-xs font-bold text-white">Activar</Text>
          </Pressable>
          <Pressable
            onPress={handleCancelReminder}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5"
          >
            <Text className="text-xs font-semibold text-slate-300">Desactivar</Text>
          </Pressable>
        </View>

        {reminderStatus ? (
          <Text className="text-xs leading-5 text-slate-300">{reminderStatus}</Text>
        ) : (
          <Text className="text-xs text-slate-500">
            Hora actual configurada: {user?.dailyReminderTime ?? '20:00'}
          </Text>
        )}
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

      <View className="rounded-2xl border border-slate-800 bg-surface p-4 gap-3">
        <Text className="text-base font-bold text-slate-100">Respaldo local JSON</Text>
        <Text className="text-xs leading-5 text-slate-400">
          Exporta o restaura tu progreso (XP, racha, PD, sub-temas, Bóveda de Errores y actividad).
        </Text>

        <View className="flex-row gap-2">
          <Pressable
            onPress={handleExportBackup}
            className="flex-1 items-center rounded-xl bg-slate-800 py-3"
          >
            <Text className="text-xs font-bold text-slate-100">Exportar / Compartir</Text>
          </Pressable>
          <Pressable
            onPress={() => setShowRestoreBox((v) => !v)}
            className="flex-1 items-center rounded-xl border border-slate-700 bg-slate-900 py-3"
          >
            <Text className="text-xs font-bold text-sky-300">Restaurar JSON</Text>
          </Pressable>
        </View>

        {backupStatus ? (
          <Text className="text-xs leading-5 text-slate-300">{backupStatus}</Text>
        ) : null}

        {backupPreview ? (
          <TextInput
            value={backupPreview}
            multiline
            editable={false}
            selectTextOnFocus
            className="max-h-36 rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[10px] text-slate-300"
          />
        ) : null}

        {showRestoreBox ? (
          <View className="gap-2">
            <TextInput
              value={restoreInput}
              onChangeText={setRestoreInput}
              multiline
              placeholder='Pega aquí tu JSON "vectordaily-backup-v1"…'
              placeholderTextColor="#475569"
              className="min-h-[100px] rounded-xl border border-sky-500/40 bg-slate-950 p-3 font-mono text-[11px] text-slate-100"
            />
            <Pressable
              onPress={handleImportBackup}
              className="items-center rounded-xl bg-emerald-600 py-3"
            >
              <Text className="text-xs font-bold text-white">Aplicar restauración</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
