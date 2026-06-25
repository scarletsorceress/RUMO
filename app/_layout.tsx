import * as Notifications from 'expo-notifications';
import { Stack } from 'expo-router';
import { useEffect, useRef } from 'react';
import { NotificationService } from '../src/services/notification.service';

export default function RootLayout() {
  const notifListenerRef = useRef<Notifications.EventSubscription | null>(null);
  const responseListenerRef = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    // Request permission as early as possible
    NotificationService.requestPermissions();

    // Listen for notifications received while the app is in the foreground
    notifListenerRef.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log('[Notification received]', notification.request.content.title);
      },
    );

    // Listen for the user tapping on a notification
    responseListenerRef.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        console.log('[Notification tapped]', response.notification.request.content.data);
        // Future: navigate to /calendario when notification is tapped
      },
    );

    return () => {
      notifListenerRef.current?.remove();
      responseListenerRef.current?.remove();
    };
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Tela de Login */}
      <Stack.Screen name="index" />

      {/* Home para Aluno e Orientador */}
      <Stack.Screen name="home" options={{ gestureEnabled: false }} />

      {/* Painel do Administrador */}
      <Stack.Screen name="admin" options={{ gestureEnabled: false }} />

      {/* Tela de Criar Equipe */}
      <Stack.Screen name="criar-equipe" />

      {/* Calendário de chamadas */}
      <Stack.Screen name="calendario" />

      {/* Agendar nova chamada */}
      <Stack.Screen name="agendar-chamada" />
    </Stack>
  );
}
