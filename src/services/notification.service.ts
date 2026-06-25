import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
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

// ─── Expo Go detection ───────────────────────────────────────────────────────
/**
 * Returns true when running inside Expo Go.
 * Scheduled local notifications with future date triggers are NOT supported
 * in Expo Go on iOS — a native development build is required.
 */
function isExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

// ─── Storage helpers ─────────────────────────────────────────────────────────
const STORAGE_KEY = '@rumo:meeting_notifications';
type NotifMap = Record<string, string[]>; // meetingId → notificationId[]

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

// ─── Service ─────────────────────────────────────────────────────────────────

export const NotificationService = {
  /**
   * Detect if scheduled local notifications are supported on this device/runtime.
   * Returns false for Expo Go on iOS (known limitation).
   */
  isSchedulingSupported(): boolean {
    if (Platform.OS === 'ios' && isExpoGo()) return false;
    return true;
  },

  /**
   * Request system permission to show notifications.
   * On iOS, also requests badge and sound entitlements.
   * Returns true if granted.
   */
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
            allowProvisional: true, // allows provisional delivery on iOS (quiet notifications)
          },
        });
        finalStatus = status;
      }

      // Android notification channel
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

  /**
   * Schedule two local notifications for a meeting:
   *  • 15 minutes before start → reminder
   *  • Exactly at start time   → "starting now"
   *
   * Uses TIME_INTERVAL trigger (seconds from now) for maximum compatibility.
   * Skips past dates silently.
   * Persists notification IDs in AsyncStorage for later cancellation.
   *
   * NOTE: On iOS with Expo Go this will silently skip scheduling because
   * iOS requires a native build for local scheduled notifications.
   */
  scheduleMeetingNotifications: async (meeting: Meeting): Promise<void> => {
    try {
      // iOS + Expo Go = not supported
      if (!NotificationService.isSchedulingSupported()) return;

      const map = await getNotifMap();
      if (map[meeting.id]?.length > 0) return; // already scheduled

      const [year, month, day] = meeting.date.split('-').map(Number);
      const [hour, minute] = meeting.startTime.split(':').map(Number);
      const startDate = new Date(year, month - 1, day, hour, minute, 0, 0);
      const reminderDate = new Date(startDate.getTime() - 15 * 60 * 1000);
      const now = new Date();

      const notifIds: string[] = [];

      // ── 15-minute reminder ─────────────────────────────────────────────────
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

      // ── On-time notification ───────────────────────────────────────────────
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
      console.warn('[NotificationService] cancelMeetingNotifications error:', error);
    }
  },

  /**
   * Sync notifications for all current user meetings:
   * - Schedule for new/unscheduled meetings.
   * - Cancel for meetings that no longer exist.
   * No-ops silently on iOS + Expo Go.
   */
  syncMeetingsNotifications: async (meetings: Meeting[]): Promise<void> => {
    if (!NotificationService.isSchedulingSupported()) return;

    try {
      const map = await getNotifMap();
      const currentIds = new Set(meetings.map((m) => m.id));

      // Cancel stale entries
      for (const meetingId of Object.keys(map)) {
        if (!currentIds.has(meetingId)) {
          await NotificationService.cancelMeetingNotifications(meetingId);
        }
      }

      // Schedule for any meeting not yet registered
      for (const meeting of meetings) {
        await NotificationService.scheduleMeetingNotifications(meeting);
      }
    } catch (error) {
      console.warn('[NotificationService] syncMeetingsNotifications error:', error);
    }
  },
};
