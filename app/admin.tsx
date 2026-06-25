import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EditUserModal } from '../components/EditUserModal';
import { Colors } from '../constants/colors';
import { AuthService } from '../src/services/auth.service';
import { Role, UserProfile } from '../src/types';
import { formatRelativeTime } from '../src/utils/formatters';

type EditableRole = 'aluno' | 'orientador';

function getRoleColor(role: Role): string {
  if (role === 'orientador') return Colors.purple;
  if (role === 'admin') return Colors.danger;
  return Colors.success;
}

function getRoleButtonActiveStyle(role: EditableRole) {
  return {
    backgroundColor: role === 'orientador' ? Colors.purple : Colors.success,
    borderColor: role === 'orientador' ? Colors.purple : Colors.success,
  };
}

export default function AdminScreen() {
  const router = useRouter();
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const [adminName, setAdminName] = useState('Admin');

  // Create user form state
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<EditableRole>('aluno');
  const [creating, setCreating] = useState(false);

  // Users list state
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Edit modal state
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const user = AuthService.getCurrentUser();
    if (!user) {
      router.replace('/');
      return;
    }

    AuthService.getProfile(user.uid).then((profile) => {
      if (!profile || profile.role !== 'admin') {
        router.replace('/home');
        return;
      }
      setAdminName(profile.fullName.split(' ')[0]);
    });

    unsubscribeRef.current = AuthService.listenToAllUsers((list) => {
      setUsers(list.filter((u) => u.role !== 'admin'));
      setLoadingUsers(false);
    });

    return () => {
      unsubscribeRef.current?.();
    };
  }, [router]);

  const handleCreateUser = async () => {
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) {
      Alert.alert('Atenção', 'Preencha todos os campos.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Atenção', 'A senha deve ter ao menos 6 caracteres.');
      return;
    }

    setCreating(true);
    const result = await AuthService.registerUser(
      newName.trim(),
      newEmail.trim(),
      newPassword,
      newRole,
    );
    setCreating(false);

    if (result.success) {
      Alert.alert('✅ Sucesso', `Conta de ${newRole} criada para ${newName.trim()}.`);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('aluno');
    } else {
      Alert.alert('Erro', result.error || 'Não foi possível criar o usuário.');
    }
  };

  const handleToggleUserStatus = (user: UserProfile) => {
    const isDeactivating = user.isActive;
    Alert.alert(
      isDeactivating ? 'Desativar Usuário' : 'Reativar Usuário',
      isDeactivating 
        ? `Deseja desativar o acesso de ${user.fullName}?\n\nEle não poderá mais fazer login no sistema, mas seu histórico será mantido.`
        : `Deseja reativar o acesso de ${user.fullName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: isDeactivating ? 'Desativar' : 'Reativar',
          style: isDeactivating ? 'destructive' : 'default',
          onPress: async () => {
            const result = isDeactivating 
              ? await AuthService.deactivateUser(user.id)
              : await AuthService.reactivateUser(user.id);
              
            if (!result.success) {
              Alert.alert('Erro', result.error || 'Não foi possível alterar o status.');
            }
          },
        },
      ],
    );
  };

  const handleLogout = () => {
    Alert.alert('Sair', 'Deseja encerrar a sessão de administrador?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await AuthService.logout();
          router.replace('/');
        },
      },
    ]);
  };

  const onlineCount = users.filter((u) => u.isOnline).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerGreeting}>Olá, {adminName} 👋</Text>
            <View style={styles.adminBadge}>
              <Ionicons name="shield-checkmark" size={12} color={Colors.white} style={{ marginRight: 4 }} />
              <Text style={styles.adminBadgeText}>ADMINISTRADOR</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Create User Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              <Ionicons name="person-add" size={18} color={Colors.primary} /> Criar Novo Usuário
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Nome completo"
              placeholderTextColor={Colors.textPlaceholder}
              value={newName}
              onChangeText={setNewName}
              editable={!creating}
            />
            <TextInput
              style={styles.input}
              placeholder="E-mail"
              placeholderTextColor={Colors.textPlaceholder}
              value={newEmail}
              onChangeText={setNewEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!creating}
            />
            <TextInput
              style={styles.input}
              placeholder="Senha (mín. 6 caracteres)"
              placeholderTextColor={Colors.textPlaceholder}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              editable={!creating}
            />

            <Text style={styles.fieldLabel}>TIPO DE CONTA</Text>
            <View style={styles.roleRow}>
              {(['aluno', 'orientador'] as EditableRole[]).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleButton, newRole === r && getRoleButtonActiveStyle(r)]}
                  onPress={() => setNewRole(r)}
                  disabled={creating}
                >
                  <Ionicons
                    name={r === 'aluno' ? 'school-outline' : 'person-outline'}
                    size={16}
                    color={newRole === r ? Colors.white : Colors.textMuted}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={[styles.roleButtonText, newRole === r && styles.roleButtonTextActive]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.createButton, creating && styles.createButtonDisabled]}
              onPress={handleCreateUser}
              disabled={creating}
            >
              {creating ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="add-circle-outline" size={20} color={Colors.white} style={{ marginRight: 8 }} />
                  <Text style={styles.createButtonText}>CRIAR USUÁRIO</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Users List Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  <Ionicons name="people" size={18} color={Colors.primary} /> Usuários
                </Text>
                {!loadingUsers && (
                  <View style={styles.onlineCountRow}>
                    <View style={styles.onlineDot} />
                    <Text style={styles.onlineCountText}>
                      {onlineCount} online · {users.length} total
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {loadingUsers ? (
              <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
            ) : users.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Nenhum usuário cadastrado ainda.</Text>
              </View>
            ) : (
              users.map((u) => (
                <View key={u.id} style={[styles.userCard, !u.isActive && styles.userCardInactive]}>
                  {/* Avatar with presence indicator */}
                  <View style={styles.avatarWrapper}>
                    <View style={[styles.avatar, !u.isActive && styles.avatarInactive]}>
                      <Text style={styles.avatarText}>
                        {u.fullName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    {u.isActive && (
                      <View
                        style={[
                          styles.presenceDot,
                          u.isOnline ? styles.presenceDotOnline : styles.presenceDotOffline,
                        ]}
                      />
                    )}
                  </View>

                  {/* User Info */}
                  <View style={styles.userInfo}>
                    <Text style={[styles.userName, !u.isActive && styles.textInactive]}>
                      {u.fullName}
                    </Text>
                    <Text style={[styles.userEmail, !u.isActive && styles.textInactive]}>
                      {u.email}
                    </Text>
                    <View style={styles.userMeta}>
                      <View style={[styles.rolePill, { backgroundColor: getRoleColor(u.role) }, !u.isActive && styles.rolePillInactive]}>
                        <Text style={styles.rolePillText}>{u.role.toUpperCase()}</Text>
                      </View>
                      
                      {!u.isActive ? (
                        <Text style={styles.inactiveBadgeText}>INATIVO</Text>
                      ) : (
                        <Text style={styles.lastSeenText}>
                          {u.isOnline ? '● Online' : formatRelativeTime(u.lastSeen)}
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.userActions}>
                    <TouchableOpacity
                      style={styles.actionIcon}
                      onPress={() => setEditingUser(u)}
                    >
                      <Ionicons name="create-outline" size={20} color={Colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionIcon, u.isActive ? styles.actionIconDelete : styles.actionIconRestore]}
                      onPress={() => handleToggleUserStatus(u)}
                    >
                      <Ionicons 
                        name={u.isActive ? "trash-outline" : "refresh-outline"} 
                        size={20} 
                        color={u.isActive ? Colors.danger : Colors.success} 
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <EditUserModal
        visible={editingUser !== null}
        user={editingUser}
        onClose={() => setEditingUser(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primary },
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerGreeting: { fontSize: 22, fontWeight: 'bold', color: Colors.white, marginBottom: 6 },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.danger,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  adminBadgeText: { color: Colors.white, fontSize: 11, fontWeight: 'bold', letterSpacing: 0.5 },
  logoutButton: { padding: 8, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.15)' },
  scrollContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
    minHeight: '100%',
  },
  section: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  onlineCountRow: { flexDirection: 'row', alignItems: 'center' },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.success,
    marginRight: 5,
  },
  onlineCountText: { fontSize: 12, color: Colors.textMuted },
  input: {
    backgroundColor: Colors.cardBackground,
    padding: 13,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.borderInput,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 8,
    marginLeft: 2,
  },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  roleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.cardBackground,
  },
  roleButtonText: { color: Colors.textMuted, fontWeight: '600', fontSize: 14 },
  roleButtonTextActive: { color: Colors.white },
  createButton: {
    backgroundColor: Colors.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  createButtonDisabled: { backgroundColor: Colors.textPlaceholder },
  createButtonText: { color: Colors.white, fontWeight: 'bold', fontSize: 15, letterSpacing: 0.5 },
  emptyBox: { paddingVertical: 24, alignItems: 'center' },
  emptyText: { color: Colors.textPlaceholder, fontSize: 14 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    gap: 10,
  },
  avatarWrapper: { position: 'relative' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: Colors.white, fontWeight: 'bold', fontSize: 18 },
  presenceDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  presenceDotOnline: { backgroundColor: Colors.success },
  presenceDotOffline: { backgroundColor: Colors.textLight },
  userInfo: { flex: 1 },
  userName: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  userEmail: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  userMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  rolePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  rolePillText: { color: Colors.white, fontSize: 9, fontWeight: 'bold', letterSpacing: 0.5 },
  lastSeenText: { fontSize: 11, color: Colors.textMuted },
  userActions: { flexDirection: 'row', gap: 4 },
  actionIcon: { padding: 8, borderRadius: 8, backgroundColor: '#EBF5FB' },
  actionIconDelete: { backgroundColor: '#FDEDEC' },
  actionIconRestore: { backgroundColor: '#E9F7EF' },
  userCardInactive: { opacity: 0.6 },
  avatarInactive: { backgroundColor: Colors.textPlaceholder },
  textInactive: { color: Colors.textMuted },
  rolePillInactive: { backgroundColor: Colors.textPlaceholder },
  inactiveBadgeText: { fontSize: 11, color: Colors.danger, fontWeight: 'bold' },
});
