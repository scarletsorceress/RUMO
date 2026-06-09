import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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

type EditableRole = "aluno" | "orientador";

/** Formata o Timestamp do Firestore em texto relativo */
function formatLastSeen(lastSeen: any): string {
  if (!lastSeen) return "Nunca visto";
  const date = lastSeen.toDate ? lastSeen.toDate() : new Date(lastSeen);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "agora pouco";
  if (minutes < 60) return `há ${minutes}min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours}h`;
  const days = Math.floor(hours / 24);
  return `há ${days}d`;
}

export default function AdminScreen() {
  const router = useRouter();
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Estado do admin logado
  const [adminNome, setAdminNome] = useState("Admin");
  const [adminId, setAdminId] = useState("");

  // Estado do formulário de criação
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [tipoNovo, setTipoNovo] = useState<EditableRole>("aluno");
  const [criando, setCriando] = useState(false);

  // Estado da lista de usuários (tempo real)
  const [usuarios, setUsuarios] = useState<UserProfile[]>([]);
  const [loadingUsuarios, setLoadingUsuarios] = useState(true);

  // Estado do modal de edição
  const [editando, setEditando] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState<UserProfile | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editTipo, setEditTipo] = useState<EditableRole>("aluno");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const user = AuthProvider.getCurrentUser();
    if (!user) {
      router.replace("/");
      return;
    }
    setAdminId(user.uid);

    // Carrega nome do admin e valida acesso
    AuthProvider.getProfile(user.uid).then((profile) => {
      if (!profile || profile.tipo_usuario !== "admin") {
        router.replace("/home");
        return;
      }
      const primeiroNome = profile.nome_completo.split(" ")[0];
      setAdminNome(primeiroNome);
    });

    // Listener em tempo real para todos os usuários
    unsubscribeRef.current = AuthProvider.listenToAllUsers((lista) => {
      setUsuarios(lista.filter((u) => u.tipo_usuario !== "admin"));
      setLoadingUsuarios(false);
    });

    return () => {
      unsubscribeRef.current?.();
    };
  }, []);

  // ── Criação de usuário ──────────────────────────────────────────────────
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
    const resultado = await AuthProvider.registerUser(
      nome.trim(),
      email.trim(),
      senha,
      tipoNovo,
    );
    setCriando(false);

    if (resultado.sucesso) {
      Alert.alert("✅ Sucesso", `Conta de ${tipoNovo} criada para ${nome.trim()}.`);
      setNome("");
      setEmail("");
      setSenha("");
      setTipoNovo("aluno");
    } else {
      Alert.alert("Erro", resultado.erro || "Não foi possível criar o usuário.");
    }
  };

  // ── Edição de usuário ──────────────────────────────────────────────────
  const abrirEdicao = (usuario: UserProfile) => {
    setUsuarioEditando(usuario);
    setEditNome(usuario.nome_completo);
    setEditEmail(usuario.email);
    setEditTipo(usuario.tipo_usuario === "orientador" ? "orientador" : "aluno");
    setEditando(true);
  };

  const fecharEdicao = () => {
    setEditando(false);
    setUsuarioEditando(null);
  };

  const handleSalvarEdicao = async () => {
    if (!usuarioEditando) return;
    if (!editNome.trim() || !editEmail.trim()) {
      Alert.alert("Atenção", "Nome e e-mail são obrigatórios.");
      return;
    }

    setSalvando(true);
    const resultado = await AuthProvider.updateUser(usuarioEditando.id, {
      nome_completo: editNome.trim(),
      email: editEmail.trim().toLowerCase(),
      tipo_usuario: editTipo,
    });
    setSalvando(false);

    if (resultado.sucesso) {
      fecharEdicao();
    } else {
      Alert.alert("Erro", resultado.erro || "Não foi possível salvar.");
    }
  };

  // ── Exclusão de usuário ────────────────────────────────────────────────
  const handleDeletarUsuario = (usuario: UserProfile) => {
    Alert.alert(
      "Remover Usuário",
      `Deseja remover ${usuario.nome_completo} do sistema?\n\nEsta ação não pode ser desfeita.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Remover",
          style: "destructive",
          onPress: async () => {
            const resultado = await AuthProvider.deleteUser(usuario.id);
            if (!resultado.sucesso) {
              Alert.alert("Erro", resultado.erro || "Não foi possível remover.");
            }
          },
        },
      ],
    );
  };

  // ── Logout ─────────────────────────────────────────────────────────────
  const handleLogout = () => {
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

  // ── Helpers de UI ──────────────────────────────────────────────────────
  const roleBadgeColor = (tipo: Role) => {
    if (tipo === "orientador") return "#8E44AD";
    if (tipo === "admin") return "#E74C3C";
    return "#27AE60";
  };

  const onlineCount = usuarios.filter((u) => u.isOnline).length;

  // ══════════════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* ── Header ── */}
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

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Criar Usuário ── */}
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

            <Text style={styles.fieldLabel}>TIPO DE CONTA</Text>
            <View style={styles.roleRow}>
              {(["aluno", "orientador"] as EditableRole[]).map((r) => (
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
                  <Ionicons
                    name="add-circle-outline"
                    size={20}
                    color="#fff"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.createBtnText}>CRIAR USUÁRIO</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* ── Lista de Usuários ── */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  <Ionicons name="people" size={18} color="#003366" /> Usuários
                </Text>
                {!loadingUsuarios && (
                  <View style={styles.onlineCountRow}>
                    <View style={styles.onlineDotSmall} />
                    <Text style={styles.onlineCountText}>
                      {onlineCount} online · {usuarios.length} total
                    </Text>
                  </View>
                )}
              </View>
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
                  {/* Avatar com indicador de presença */}
                  <View style={styles.avatarWrapper}>
                    <View style={styles.userAvatar}>
                      <Text style={styles.userAvatarText}>
                        {u.nome_completo.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.presenceDot,
                        u.isOnline ? styles.presenceDotOnline : styles.presenceDotOffline,
                      ]}
                    />
                  </View>

                  {/* Info */}
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{u.nome_completo}</Text>
                    <Text style={styles.userEmail}>{u.email}</Text>
                    <View style={styles.userMetaRow}>
                      <View
                        style={[
                          styles.rolePill,
                          { backgroundColor: roleBadgeColor(u.tipo_usuario) },
                        ]}
                      >
                        <Text style={styles.rolePillText}>
                          {u.tipo_usuario.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.lastSeenText}>
                        {u.isOnline ? "● Online" : formatLastSeen(u.lastSeen)}
                      </Text>
                    </View>
                  </View>

                  {/* Ações */}
                  <View style={styles.userActions}>
                    <TouchableOpacity
                      style={styles.actionIcon}
                      onPress={() => abrirEdicao(u)}
                    >
                      <Ionicons name="create-outline" size={20} color="#003366" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionIcon, styles.actionIconDelete]}
                      onPress={() => handleDeletarUsuario(u)}
                    >
                      <Ionicons name="trash-outline" size={20} color="#E74C3C" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Modal de Edição ── */}
      <Modal
        visible={editando}
        transparent
        animationType="slide"
        onRequestClose={fecharEdicao}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Usuário</Text>
              <TouchableOpacity onPress={fecharEdicao} disabled={salvando}>
                <Ionicons name="close" size={24} color="#2C3E50" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>NOME COMPLETO</Text>
            <TextInput
              style={styles.modalInput}
              value={editNome}
              onChangeText={setEditNome}
              placeholder="Nome completo"
              placeholderTextColor="#95a5a6"
              editable={!salvando}
            />

            <Text style={styles.modalLabel}>E-MAIL</Text>
            <TextInput
              style={styles.modalInput}
              value={editEmail}
              onChangeText={setEditEmail}
              placeholder="E-mail"
              placeholderTextColor="#95a5a6"
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!salvando}
            />

            <Text style={styles.modalLabel}>TIPO DE CONTA</Text>
            <View style={styles.roleRow}>
              {(["aluno", "orientador"] as EditableRole[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleBtn, editTipo === r && styles.roleBtnActive(r)]}
                  onPress={() => setEditTipo(r)}
                  disabled={salvando}
                >
                  <Ionicons
                    name={r === "aluno" ? "school-outline" : "person-outline"}
                    size={15}
                    color={editTipo === r ? "#fff" : "#7f8c8d"}
                    style={{ marginRight: 5 }}
                  />
                  <Text style={[styles.roleBtnText, editTipo === r && styles.roleBtnTextActive]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalBtnCancel}
                onPress={fecharEdicao}
                disabled={salvando}
              >
                <Text style={styles.modalBtnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtnSave, salvando && styles.createBtnDisabled]}
                onPress={handleSalvarEdicao}
                disabled={salvando}
              >
                {salvando ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalBtnSaveText}>Salvar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    alignItems: "flex-start",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#003366",
    marginBottom: 4,
  },
  onlineCountRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  onlineDotSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#27AE60",
    marginRight: 5,
  },
  onlineCountText: {
    fontSize: 12,
    color: "#7F8C8D",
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
    gap: 10,
  },
  avatarWrapper: {
    position: "relative",
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#003366",
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },
  presenceDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#fff",
  },
  presenceDotOnline: {
    backgroundColor: "#27AE60",
  },
  presenceDotOffline: {
    backgroundColor: "#BDC3C7",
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
    fontSize: 12,
    color: "#7F8C8D",
    marginTop: 1,
  },
  userMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 5,
  },
  rolePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  rolePillText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  lastSeenText: {
    fontSize: 11,
    color: "#7F8C8D",
  },
  userActions: {
    flexDirection: "row",
    gap: 4,
  },
  actionIcon: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: "#EBF5FB",
  },
  actionIconDelete: {
    backgroundColor: "#FDEDEC",
  },
  // ── Modal ──────────────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#003366",
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#7F8C8D",
    letterSpacing: 1,
    marginBottom: 6,
    marginLeft: 2,
  },
  modalInput: {
    backgroundColor: "#F9F9F9",
    padding: 13,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E8E8E8",
    fontSize: 15,
    color: "#2C3E50",
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  modalBtnCancel: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    alignItems: "center",
  },
  modalBtnCancelText: {
    color: "#7F8C8D",
    fontWeight: "600",
    fontSize: 15,
  },
  modalBtnSave: {
    flex: 2,
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#003366",
    alignItems: "center",
  },
  modalBtnSaveText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
});
