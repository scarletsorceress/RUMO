import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import { TeamService } from '../src/services/team.service';

export default function CreateTeamScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [studentEmails, setStudentEmails] = useState('');

  const handleSave = async () => {
    if (!name || !topic || !studentEmails) {
      return Alert.alert('Atenção', 'Preencha todos os campos, incluindo os alunos.');
    }

    const result = await TeamService.create(name, topic, studentEmails);

    if (result.success) {
      Alert.alert('Sucesso', 'Equipe registrada no sistema!');
      router.back();
    } else {
      Alert.alert('Erro', result.error || 'Não foi possível criar. Verifique suas permissões.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <Text style={styles.title}>Nova Equipe</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Nome da Equipe</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Ex: Grupo Alpha"
          placeholderTextColor={Colors.textPlaceholder}
        />

        <Text style={styles.label}>Tema do TCC</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={topic}
          onChangeText={setTopic}
          placeholder="Descreva o problema de pesquisa..."
          placeholderTextColor={Colors.textPlaceholder}
          multiline
        />

        <Text style={styles.label}>E-mails dos Alunos (separados por vírgula)</Text>
        <TextInput
          style={styles.input}
          value={studentEmails}
          onChangeText={setStudentEmails}
          placeholder="aluno1@tcc.com, aluno2@tcc.com"
          placeholderTextColor={Colors.textPlaceholder}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>SALVAR EQUIPE</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelButton} onPress={() => router.back()}>
          <Text style={styles.cancelButtonText}>Cancelar</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: 20,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.primary,
    marginBottom: 20,
    textAlign: 'center',
  },
  card: {
    backgroundColor: Colors.white,
    padding: 20,
    borderRadius: 12,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: 'bold',
    color: Colors.textMuted,
    marginBottom: 5,
    marginLeft: 5,
  },
  input: {
    backgroundColor: Colors.cardBackground,
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    color: Colors.textPrimary,
  },
  textArea: { height: 80, textAlignVertical: 'top' },
  saveButton: {
    backgroundColor: Colors.primary,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  saveButtonText: { color: Colors.white, fontWeight: 'bold' },
  cancelButton: { padding: 15, alignItems: 'center', marginTop: 5 },
  cancelButtonText: { color: Colors.textPlaceholder, fontWeight: 'bold' },
});
