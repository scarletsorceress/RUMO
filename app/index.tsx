import { onAuthStateChanged } from 'firebase/auth';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import { auth } from '../lib/firebase';
import { AuthService } from '../src/services/auth.service';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Redirect already-authenticated users to the correct screen
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const profile = await AuthService.getProfile(user.uid);
        router.replace(profile?.role === 'admin' ? '/admin' : '/home');
      }
    });
    return unsubscribe;
  }, [router]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Erro', 'Preencha e-mail e senha.');
      return;
    }

    setLoading(true);
    try {
      const user = await AuthService.login(email, password);
      const profile = await AuthService.getProfile(user.uid);
      router.replace(profile?.role === 'admin' ? '/admin' : '/home');
    } catch (error: any) {
      if (error.message === 'ACCOUNT_DEACTIVATED') {
        Alert.alert(
          'Conta Desativada',
          'Sua conta foi desativada pelo administrador. Entre em contato para mais informações.',
        );
      } else {
        Alert.alert('Acesso Negado', 'E-mail ou senha incorretos.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.logoText}>RUMO</Text>
      <Text style={styles.tagline}>Gestão de TCC & Equipes</Text>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder="E-mail"
          placeholderTextColor={Colors.textMuted}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!loading}
        />
        <TextInput
          style={styles.input}
          placeholder="Senha"
          placeholderTextColor={Colors.textMuted}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          editable={!loading}
        />

        <TouchableOpacity
          style={[styles.loginButton, loading && styles.loginButtonDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.loginButtonText}>ENTRAR</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    padding: 20,
  },
  logoText: { fontSize: 42, fontWeight: '900', color: Colors.white, textAlign: 'center' },
  tagline: { color: Colors.textLight, textAlign: 'center', marginBottom: 30, letterSpacing: 1 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 15,
    padding: 25,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  input: {
    backgroundColor: Colors.cardBackground,
    padding: 15,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  loginButton: {
    backgroundColor: Colors.success,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  loginButtonDisabled: { backgroundColor: Colors.textPlaceholder },
  loginButtonText: { color: Colors.white, fontWeight: 'bold', fontSize: 16, letterSpacing: 1 },
});