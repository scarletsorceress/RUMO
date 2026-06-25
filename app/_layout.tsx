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
    // Request permission as early as possible
    NotificationService.requestPermissions();

    // Warn the user if running on iOS Expo Go (scheduled notifications won't work)
    const isExpoGo = Constants.appOwnership === 'expo';
    if (Platform.OS === 'ios' && isExpoGo) {
      Alert.alert(
        '⚠️ Notificações limitadas no iOS',
        'Notificações agendadas de reuniões não funcionam no Expo Go no iOS.\n\nPara ativar as notificações, crie um build de desenvolvimento:\n\nnpx expo run:ios',
        [{ text: 'Entendido', style: 'default' }],
      );
    }

    // Listen for notifications received while the app is in the foreground
    notifListenerRef.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log('[Notification received]', notification.request.content.title);
      },
    );

    // Listen for the user tapping on a notification → navigate to calendar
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
