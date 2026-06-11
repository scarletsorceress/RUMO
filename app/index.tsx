import { auth } from "../lib/firebase";
import { useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AuthProvider } from "../src/services/auth.service";

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);

  // Se já estiver autenticado, redireciona baseado no perfil
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const profile = await AuthProvider.getProfile(user.uid);
        if (profile?.tipo_usuario === "admin") {
          router.replace("/admin");
        } else {
          router.replace("/home");
        }
      }
    });
    return unsubscribe;
  }, [router]);

  const handleLogin = async () => {
    if (!email || !senha) {
      Alert.alert("Erro", "Preencha e-mail e senha.");
      return;
    }

    setLoading(true);
    try {
      const user = await AuthProvider.login(email, senha);
      const profile = await AuthProvider.getProfile(user.uid);

      if (profile?.tipo_usuario === "admin") {
        router.replace("/admin");
      } else {
        router.replace("/home");
      }
    } catch (error: any) {
      if (error.message === "ACCOUNT_DEACTIVATED") {
        Alert.alert(
          "Conta Desativada",
          "Sua conta foi desativada pelo administrador. Entre em contato para mais informações.",
        );
      } else {
        Alert.alert("Acesso Negado", "E-mail ou senha incorretos.");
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
          placeholderTextColor="#7F8C8D"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!loading}
        />
        <TextInput
          style={styles.input}
          placeholder="Senha"
          placeholderTextColor="#7F8C8D"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          editable={!loading}
        />

        <TouchableOpacity
          style={[styles.btnPrimary, loading && styles.btnDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.btnPrimaryText}>ENTRAR</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#003366",
    justifyContent: "center",
    padding: 20,
  },
  logoText: {
    fontSize: 42,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
  },
  tagline: {
    color: "#BDC3C7",
    textAlign: "center",
    marginBottom: 30,
    letterSpacing: 1,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 25,
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  input: {
    backgroundColor: "#F9F9F9",
    padding: 15,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    fontSize: 15,
    color: "#2C3E50",
  },
  btnPrimary: {
    backgroundColor: "#27AE60",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  btnDisabled: {
    backgroundColor: "#95a5a6",
  },
  btnPrimaryText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16,
    letterSpacing: 1,
  },
});