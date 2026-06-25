import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Meeting } from '../types';

// ─── Notification handler (shown even when app is in foreground) ─────────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const STORAGE_KEY = '@rumo:meeting_notifications';

/** Map stored in AsyncStorage: { [meetingId]: notificationId[] } */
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

// ─────────────────────────────────────────────────────────────────────────────

export const NotificationService = {
  /**
   * Request system permission to show notifications.
   * Also creates the Android notification channel.
   * Returns true if granted.
   */
  requestPermissions: async (): Promise<boolean> => {
    try {
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;

      if (existing !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('rumo-reunioes', {
          name: 'Reuniões',
          description: 'Avisos de chamadas e reuniões agendadas',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 300, 200, 300],
          lightColor: '#5B5FC7',
          sound: 'default',
        });
      }

      return finalStatus === 'granted';
    } catch (error) {
      console.warn('NotificationService.requestPermissions error:', error);
      return false;
    }
  },

  /**
   * Schedule two notifications for a meeting:
   *  • 15 minutes before start → reminder
   *  • Exactly at start time   → "starting now"
   *
   * Skips past dates silently. Saves notification IDs to AsyncStorage
   * so they can be cancelled later.
   */
  scheduleMeetingNotifications: async (meeting: Meeting): Promise<void> => {
    try {
      const map = await getNotifMap();
      // Already scheduled for this meeting — skip
      if (map[meeting.id]?.length > 0) return;

      const [year, month, day] = meeting.date.split('-').map(Number);
      const [hour, minute] = meeting.startTime.split(':').map(Number);
      const startDate = new Date(year, month - 1, day, hour, minute, 0, 0);
      const reminderDate = new Date(startDate.getTime() - 15 * 60 * 1000);
      const now = new Date();

      const notifIds: string[] = [];

      // ── 15-minute reminder ──────────────────────────────────────────────
      if (reminderDate > now) {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: '📅 Reunião em 15 minutos',
            body: `${meeting.title} · ${meeting.teamName}`,
            data: { meetingId: meeting.id, type: 'reminder' },
            sound: 'default',
            ...(Platform.OS === 'android' && { channelId: 'rumo-reunioes' }),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminderDate },
        });
        notifIds.push(id);
      }

      // ── On-time notification ────────────────────────────────────────────
      if (startDate > now) {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: '🔔 Reunião começando agora!',
            body: `${meeting.title} · ${meeting.teamName}`,
            data: { meetingId: meeting.id, type: 'start' },
            sound: 'default',
            ...(Platform.OS === 'android' && { channelId: 'rumo-reunioes' }),
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: startDate },
        });
        notifIds.push(id);
      }

      if (notifIds.length > 0) {
        map[meeting.id] = notifIds;
        await saveNotifMap(map);
      }
    } catch (error) {
      console.warn('NotificationService.scheduleMeetingNotifications error:', error);
    }
  },

  /**
   * Cancel all scheduled notifications for a meeting and remove from storage.
   */
  cancelMeetingNotifications: async (meetingId: string): Promise<void> => {
    try {
      const map = await getNotifMap();
      const ids = map[meetingId] ?? [];
      await Promise.all(
        ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)),
      );
      delete map[meetingId];
      await saveNotifMap(map);
    } catch (error) {
      console.warn('NotificationService.cancelMeetingNotifications error:', error);
    }
  },

  /**
   * Sync notifications for all current user meetings:
   * - Schedule for new/unscheduled meetings.
   * - Cancel for meetings that no longer exist in the list.
   */
  syncMeetingsNotifications: async (meetings: Meeting[]): Promise<void> => {
    try {
      const map = await getNotifMap();
      const currentIds = new Set(meetings.map((m) => m.id));

      // Cancel stale notifications (meetings deleted elsewhere)
      for (const meetingId of Object.keys(map)) {
        if (!currentIds.has(meetingId)) {
          await NotificationService.cancelMeetingNotifications(meetingId);
        }
      }

      // Schedule for any meeting that doesn't have notifications yet
      for (const meeting of meetings) {
        await NotificationService.scheduleMeetingNotifications(meeting);
      }
    } catch (error) {
      console.warn('NotificationService.syncMeetingsNotifications error:', error);
    }
  },
};
