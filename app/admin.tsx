import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthProvider, Role, UserProfile } from "../src/services/auth.service";

type NewUserRole = "aluno" | "orientador";

export default function AdminScreen() {
  const router = useRouter();

  // Estado do admin logado
  const [adminNome, setAdminNome] = useState("Admin");

  // Estado do formulário de criação
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [tipoNovo, setTipoNovo] = useState<NewUserRole>("aluno");
  const [criando, setCriando] = useState(false);

  // Estado da lista de usuários
  const [usuarios, setUsuarios] = useState<UserProfile[]>([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState(true);

  useEffect(() => {
    const user = AuthProvider.getCurrentUser();
    if (!user) {
      router.replace("/");
      return;
    }

    // Carrega nome do admin
    AuthProvider.getProfile(user.uid).then((profile) => {
      if (profile) {
        const primeiroNome = profile.nome_completo.split(" ")[0];
        setAdminNome(primeiroNome);
        // Segurança: redireciona se não for admin
        if (profile.tipo_usuario !== "admin") {
          router.replace("/home");
        }
      }
    });

    carregarUsuarios();
  }, []);

  const carregarUsuarios = async () => {
    setLoadingUsuarios(true);
    const lista = await AuthProvider.getAllUsers();
    // Filtra o próprio admin da lista
    setUsuarios(lista.filter((u) => u.tipo_usuario !== "admin"));
    setLoadingUsuarios(false);
  };

  const handleCriarUsuario = async () => {
    if (!nome.trim() || !email.trim() || !senha.trim()) {
      Alert.alert("Atenção", "Preencha todos os campos.");
      return;
    }
    if (senha.length < 6) {
      Alert.alert("Atenção", "A senha deve ter ao menos 6 caracteres.");
      return;
    }

    setCriando(true);
    const resultado = await AuthProvider.registerUser(nome.trim(), email.trim(), senha, tipoNovo);
    setCriando(false);

    if (resultado.sucesso) {
      Alert.alert("✅ Sucesso", `Conta de ${tipoNovo} criada para ${nome.trim()}.`);
      setNome("");
      setEmail("");
      setSenha("");
      setTipoNovo("aluno");
      carregarUsuarios(); // Recarrega a lista
    } else {
      Alert.alert("Erro", resultado.erro || "Não foi possível criar o usuário.");
    }
  };

  const handleLogout = async () => {
    Alert.alert("Sair", "Deseja encerrar a sessão de administrador?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sair",
        style: "destructive",
        onPress: async () => {
          await AuthProvider.logout();
          router.replace("/");
        },
      },
    ]);
  };

  const roleBadgeColor = (tipo: Role) => {
    if (tipo === "orientador") return "#8E44AD";
    if (tipo === "admin") return "#E74C3C";
    return "#27AE60";
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerGreeting}>Olá, {adminNome} 👋</Text>
            <View style={styles.adminBadge}>
              <Ionicons name="shield-checkmark" size={12} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.adminBadgeText}>ADMINISTRADOR</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

          {/* ── Formulário de criação ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="person-add" size={18} color="#003366" /> Criar Novo Usuário
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Nome completo"
              placeholderTextColor="#95a5a6"
              value={nome}
              onChangeText={setNome}
              editable={!criando}
            />

            <TextInput
              style={styles.input}
              placeholder="E-mail"
              placeholderTextColor="#95a5a6"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!criando}
            />

            <TextInput
              style={styles.input}
              placeholder="Senha (mín. 6 caracteres)"
              placeholderTextColor="#95a5a6"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry
              editable={!criando}
            />

            {/* Seletor de tipo */}
            <Text style={styles.fieldLabel}>TIPO DE CONTA</Text>
            <View style={styles.roleRow}>
              {(["aluno", "orientador"] as NewUserRole[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleBtn, tipoNovo === r && styles.roleBtnActive(r)]}
                  onPress={() => setTipoNovo(r)}
                  disabled={criando}
                >
                  <Ionicons
                    name={r === "aluno" ? "school-outline" : "person-outline"}
                    size={16}
                    color={tipoNovo === r ? "#fff" : "#7f8c8d"}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.roleBtnText, tipoNovo === r && styles.roleBtnTextActive]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.createBtn, criando && styles.createBtnDisabled]}
              onPress={handleCriarUsuario}
              disabled={criando}
            >
              {criando ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="add-circle-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.createBtnText}>CRIAR USUÁRIO</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* ── Lista de usuários ── */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                <Ionicons name="people" size={18} color="#003366" /> Usuários Cadastrados
              </Text>
              <TouchableOpacity onPress={carregarUsuarios} style={styles.refreshBtn}>
                <Ionicons name="refresh-outline" size={18} color="#003366" />
              </TouchableOpacity>
            </View>

            {loadingUsuarios ? (
              <ActivityIndicator color="#003366" style={{ marginTop: 20 }} />
            ) : usuarios.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Nenhum usuário cadastrado ainda.</Text>
              </View>
            ) : (
              usuarios.map((u) => (
                <View key={u.id} style={styles.userCard}>
                  <View style={styles.userAvatar}>
                    <Text style={styles.userAvatarText}>
                      {u.nome_completo.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{u.nome_completo}</Text>
                    <Text style={styles.userEmail}>{u.email}</Text>
                  </View>
                  <View style={[styles.rolePill, { backgroundColor: roleBadgeColor(u.tipo_usuario) }]}>
                    <Text style={styles.rolePillText}>{u.tipo_usuario.toUpperCase()}</Text>
                  </View>
                </View>
              ))
            )}
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#003366",
  },
  header: {
    backgroundColor: "#003366",
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerGreeting: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 6,
  },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E74C3C",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  adminBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  logoutBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  scrollContent: {
    backgroundColor: "#F4F6F8",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
    minHeight: "100%",
  },
  section: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#003366",
    marginBottom: 16,
  },
  refreshBtn: {
    padding: 4,
  },
  input: {
    backgroundColor: "#F9F9F9",
    padding: 13,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    fontSize: 15,
    color: "#2C3E50",
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7F8C8D",
    letterSpacing: 1,
    marginBottom: 8,
    marginLeft: 2,
  },
  roleRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  roleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    backgroundColor: "#F9F9F9",
  },
  roleBtnActive: (tipo: string) => ({
    backgroundColor: tipo === "orientador" ? "#8E44AD" : "#27AE60",
    borderColor: tipo === "orientador" ? "#8E44AD" : "#27AE60",
  }),
  roleBtnText: {
    color: "#7f8c8d",
    fontWeight: "600",
    fontSize: 14,
  },
  roleBtnTextActive: {
    color: "#fff",
  },
  createBtn: {
    backgroundColor: "#003366",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  createBtnDisabled: {
    backgroundColor: "#95a5a6",
  },
  createBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 15,
    letterSpacing: 0.5,
  },
  emptyBox: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptyText: {
    color: "#95a5a6",
    fontSize: 14,
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#003366",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  userAvatarText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2C3E50",
  },
  userEmail: {
    fontSize: 13,
    color: "#7F8C8D",
    marginTop: 2,
  },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  rolePillText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
});
