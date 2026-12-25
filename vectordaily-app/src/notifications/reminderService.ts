import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { parseReminderTime } from './reminderTime';

const DAILY_CHANNEL_ID = 'daily-reminder';

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore handler registration issues in restricted environments
  }
}

export async function scheduleDailyReminder(
  hhmm: string
): Promise<{ scheduled: boolean; formattedTime?: string; message: string }> {
  const parsed = parseReminderTime(hhmm);
  if (!parsed) {
    return {
      scheduled: false,
      message: 'Formato de hora inválido. Usa HH:MM en 24h (ej: 08:30 o 20:00).',
    };
  }

  if (Platform.OS === 'web') {
    return {
      scheduled: false,
      formattedTime: parsed.formatted,
      message: `Hora ${parsed.formatted} guardada. Las notificaciones del sistema solo se activan en Android/iOS.`,
    };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(DAILY_CHANNEL_ID, {
        name: 'Recordatorio diario VectorDaily',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: 'default',
      });
    }

    const currentPerms = await Notifications.getPermissionsAsync();
    let granted = currentPerms.status === 'granted';
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.status === 'granted';
    }

    if (!granted) {
      return {
        scheduled: false,
        formattedTime: parsed.formatted,
        message: 'Hora guardada, pero el permiso de notificaciones fue denegado en el sistema.',
      };
    }

    await Notifications.cancelAllScheduledNotificationsAsync();

    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⚡ VectorDaily · Tu reto diario',
        body: 'Dedica 2 minutos de álgebra para IA y mantén tu racha activa.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        channelId: DAILY_CHANNEL_ID,
        hour: parsed.hour,
        minute: parsed.minute,
      },
    });

    return {
      scheduled: true,
      formattedTime: parsed.formatted,
      message: `Recordatorio diario programado todos los días a las ${parsed.formatted}.`,
    };
  } catch (err) {
    return {
      scheduled: false,
      formattedTime: parsed.formatted,
      message: `Hora ${parsed.formatted} guardada. No se pudo programar la notificación local en este entorno (${
        err instanceof Error ? err.message : 'error desconocido'
      }).`,
    };
  }
}

export async function cancelDailyReminders(): Promise<string> {
  if (Platform.OS === 'web') {
    return 'Notificaciones desactivadas (en Web no se programan alertas del sistema).';
  }
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    return 'Recordatorio diario desactivado.';
  } catch {
    return 'No había recordatorios activos para cancelar.';
  }
}
