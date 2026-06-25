import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Alert, Platform } from 'react-native';
import { NotificationService } from '../src/services/notification.service';

export default function RootLayout() {
  const notifListenerRef = useRef<Notifications.EventSubscription | null>(null);
  const responseListenerRef = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    NotificationService.requestPermissions();

    if (Platform.OS === 'ios' && Constants.appOwnership === 'expo') {
      Alert.alert(
        '⚠️ Notificações limitadas no iOS',
        'Notificações agendadas não funcionam no Expo Go no iOS.\n\nPara ativá-las, crie um build nativo:\n\nnpx expo run:ios',
        [{ text: 'Entendido', style: 'default' }],
      );
    }

    notifListenerRef.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log('[Notification received]', notification.request.content.title);
      },
    );

    responseListenerRef.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        console.log('[Notification tapped]', response.notification.request.content.data);
      },
    );

    return () => {
      notifListenerRef.current?.remove();
      responseListenerRef.current?.remove();
    };
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="home" options={{ gestureEnabled: false }} />
      <Stack.Screen name="admin" options={{ gestureEnabled: false }} />
      <Stack.Screen name="criar-equipe" />
      <Stack.Screen name="calendario" />
      <Stack.Screen name="agendar-chamada" />
    </Stack>
  );
}
