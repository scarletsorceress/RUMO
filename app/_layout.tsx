import { Stack } from "expo-router";

export default function RootLayout() {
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
    </Stack>
  );
}
