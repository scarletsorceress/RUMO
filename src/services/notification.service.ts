import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Meeting } from '../types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Notificações agendadas com data futura não funcionam no Expo Go no iOS.
// É necessário um build nativo: npx expo run:ios
function isExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

const STORAGE_KEY = '@rumo:meeting_notifications';
type NotifMap = Record<string, string[]>;

async function getNotifMap(): Promise<NotifMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function saveNotifMap(map: NotifMap): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export const NotificationService = {
  isSchedulingSupported(): boolean {
    return !(Platform.OS === 'ios' && isExpoGo());
  },

  requestPermissions: async (): Promise<boolean> => {
    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;

      if (existing !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
            allowDisplayInCarPlay: false,
            allowCriticalAlerts: false,
            provideAppNotificationSettings: false,
            allowProvisional: true,
          },
        });
        finalStatus = status;
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('rumo-reunioes', {
          name: 'Reuniões',
          description: 'Avisos de chamadas e reuniões agendadas',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 300, 200, 300],
          lightColor: '#003366',
          sound: 'default',
        });
      }

      return finalStatus === 'granted';
    } catch (error) {
      console.warn('[NotificationService] requestPermissions error:', error);
      return false;
    }
  },

  // Agenda 2 notificações: 15 min antes e exatamente no início.
  // Usa TIME_INTERVAL (segundos a partir de agora) para maior compatibilidade entre plataformas.
  scheduleMeetingNotifications: async (meeting: Meeting): Promise<void> => {
    try {
      if (!NotificationService.isSchedulingSupported()) return;

      const map = await getNotifMap();
      if (map[meeting.id]?.length > 0) return;

      const [year, month, day] = meeting.date.split('-').map(Number);
      const [hour, minute] = meeting.startTime.split(':').map(Number);
      const startDate = new Date(year, month - 1, day, hour, minute, 0, 0);
      const reminderDate = new Date(startDate.getTime() - 15 * 60 * 1000);
      const now = new Date();

      const notifIds: string[] = [];

      const secondsToReminder = Math.floor((reminderDate.getTime() - now.getTime()) / 1000);
      if (secondsToReminder > 0) {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: '📅 Reunião em 15 minutos',
            body: `${meeting.title} · ${meeting.teamName}`,
            data: { meetingId: meeting.id, type: 'reminder' },
            sound: 'default',
            ...(Platform.OS === 'android' && { channelId: 'rumo-reunioes' }),
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: secondsToReminder,
            repeats: false,
          },
        });
        notifIds.push(id);
      }

      const secondsToStart = Math.floor((startDate.getTime() - now.getTime()) / 1000);
      if (secondsToStart > 0) {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: '🔔 Reunião começando agora!',
            body: `${meeting.title} · ${meeting.teamName}`,
            data: { meetingId: meeting.id, type: 'start' },
            sound: 'default',
            ...(Platform.OS === 'android' && { channelId: 'rumo-reunioes' }),
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: secondsToStart,
            repeats: false,
          },
        });
        notifIds.push(id);
      }

      if (notifIds.length > 0) {
        map[meeting.id] = notifIds;
        await saveNotifMap(map);
      }
    } catch (error) {
      console.warn('[NotificationService] scheduleMeetingNotifications error:', error);
    }
  },

  cancelMeetingNotifications: async (meetingId: string): Promise<void> => {
    try {
      const map = await getNotifMap();
      const ids = map[meetingId] ?? [];
      await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
      delete map[meetingId];
      await saveNotifMap(map);
    } catch (error) {
      console.warn('[NotificationService] cancelMeetingNotifications error:', error);
    }
  },

  syncMeetingsNotifications: async (meetings: Meeting[]): Promise<void> => {
    if (!NotificationService.isSchedulingSupported()) return;

    try {
      const map = await getNotifMap();
      const currentIds = new Set(meetings.map((m) => m.id));

      for (const meetingId of Object.keys(map)) {
        if (!currentIds.has(meetingId)) {
          await NotificationService.cancelMeetingNotifications(meetingId);
        }
      }

      for (const meeting of meetings) {
        await NotificationService.scheduleMeetingNotifications(meeting);
      }
    } catch (error) {
      console.warn('[NotificationService] syncMeetingsNotifications error:', error);
    }
  },
};
