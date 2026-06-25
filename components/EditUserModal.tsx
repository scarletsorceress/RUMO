import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import { AuthService } from '../src/services/auth.service';
import { Role, UserProfile } from '../src/types';

type EditableRole = 'aluno' | 'orientador';

interface Props {
  visible: boolean;
  user: UserProfile | null;
  onClose: () => void;
}

function getRoleButtonActiveStyle(role: EditableRole) {
  return {
    backgroundColor: role === 'orientador' ? Colors.purple : Colors.success,
    borderColor: role === 'orientador' ? Colors.purple : Colors.success,
  };
}

export function EditUserModal({ visible, user, onClose }: Props) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<EditableRole>('aluno');
  const [saving, setSaving] = useState(false);

  // Sync local form state whenever the user prop changes (i.e. a different user is selected)
  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email);
      setRole(user.role === 'orientador' ? 'orientador' : 'aluno');
    }
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    if (!fullName.trim() || !email.trim()) {
      Alert.alert('Atenção', 'Nome e e-mail são obrigatórios.');
      return;
    }

    setSaving(true);
    const result = await AuthService.updateUser(user.id, {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role,
    });
    setSaving(false);

    if (result.success) {
      onClose();
    } else {
      Alert.alert('Erro', result.error || 'Não foi possível salvar.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>

          <View style={styles.header}>
            <Text style={styles.title}>Editar Usuário</Text>
            <TouchableOpacity onPress={onClose} disabled={saving}>
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>NOME COMPLETO</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Nome completo"
            placeholderTextColor={Colors.textPlaceholder}
            editable={!saving}
          />

          <Text style={styles.label}>E-MAIL</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="E-mail"
            placeholderTextColor={Colors.textPlaceholder}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!saving}
          />

          <Text style={styles.label}>TIPO DE CONTA</Text>
          <View style={styles.roleRow}>
            {(['aluno', 'orientador'] as EditableRole[]).map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.roleButton, role === r && getRoleButtonActiveStyle(r)]}
                onPress={() => setRole(r)}
                disabled={saving}
              >
                <Ionicons
                  name={r === 'aluno' ? 'school-outline' : 'person-outline'}
                  size={15}
                  color={role === r ? Colors.white : Colors.textMuted}
                  style={styles.roleIcon}
                />
                <Text style={[styles.roleButtonText, role === r && styles.roleButtonTextActive]}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={saving}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.saveButtonText}>Salvar</Text>
              )}
            </TouchableOpacity>
          </View>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: { fontSize: 20, fontWeight: '700', color: Colors.primary },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 1,
    marginBottom: 6,
    marginLeft: 2,
  },
  input: {
    backgroundColor: Colors.cardBackground,
    padding: 13,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.borderInput,
    fontSize: 15,
    color: Colors.textPrimary,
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
  roleIcon: { marginRight: 5 },
  roleButtonText: { color: Colors.textMuted, fontWeight: '600', fontSize: 14 },
  roleButtonTextActive: { color: Colors.white },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  cancelButtonText: { color: Colors.textMuted, fontWeight: '600', fontSize: 15 },
  saveButton: {
    flex: 2,
    padding: 14,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  saveButtonDisabled: { backgroundColor: Colors.textPlaceholder },
  saveButtonText: { color: Colors.white, fontWeight: '700', fontSize: 15 },
});
