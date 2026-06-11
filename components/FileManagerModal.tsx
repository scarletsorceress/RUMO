import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import { DocumentService } from '../src/services/document.service';
import { Team, TeamFile } from '../src/types';
import { formatDateTime, formatFileSize } from '../src/utils/formatters';

interface Props {
  visible: boolean;
  team: Team | null;
  onClose: () => void;
  onOpenChat: () => void;
}

function getStatusStyle(status: TeamFile['status']) {
  if (status === 'approved') return styles.statusApproved;
  if (status === 'reviewed') return styles.statusReviewed;
  return null;
}

export function FileManagerModal({ visible, team, onClose, onOpenChat }: Props) {
  const [files, setFiles] = useState<TeamFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!team || !visible) {
      setFiles([]);
      return;
    }

    setLoadingFiles(true);
    const unsubscribe = DocumentService.listenToTeamFiles(team.id, (docs) => {
      setFiles(docs);
      setLoadingFiles(false);
    });

    return () => unsubscribe();
  }, [team, visible]);

  const handlePickAndUpload = async () => {
    if (!team) return;

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) return;

      setUploading(true);

      const res = await DocumentService.uploadFile(
        team.id,
        team.name,
        asset.uri,
        asset.name,
        asset.size || 0,
        files.length,
      );

      setUploading(false);

      if (res.success) {
        Alert.alert('✅ Sucesso', 'Arquivo enviado com sucesso!');
      } else {
        Alert.alert('❌ Erro', res.error || 'Falha ao enviar arquivo. Tente novamente.');
      }
    } catch (err: any) {
      setUploading(false);
      Alert.alert('❌ Erro', 'Erro ao selecionar ou enviar arquivo: ' + err.message);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleContainer}>
              <Text style={styles.title}>{team?.name || 'Equipe'}</Text>
              <Text style={styles.subtitle}>Gestão de Arquivos e TCC</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* File History */}
          <Text style={styles.sectionLabel}>Histórico de Versões</Text>

          <View style={styles.listContainer}>
            {loadingFiles ? (
              <ActivityIndicator color={Colors.primary} size="large" style={styles.spinner} />
            ) : files.length === 0 ? (
              <View style={styles.emptyFiles}>
                <Text style={styles.emptyFilesText}>Nenhum arquivo enviado ainda.</Text>
              </View>
            ) : (
              <FlatList
                data={files}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.fileCard}
                    onPress={() => {
                      if (item.url) {
                        Linking.openURL(item.url).catch((err) =>
                          Alert.alert('Erro', 'Não foi possível abrir o link: ' + err.message),
                        );
                      }
                    }}
                  >
                    <Ionicons
                      name={item.fileType === 'pdf' ? 'document-text' : 'document'}
                      size={32}
                      color={item.fileType === 'pdf' ? Colors.danger : Colors.blue}
                      style={styles.fileIcon}
                    />
                    <View style={styles.fileInfo}>
                      <Text style={styles.fileName} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.fileOriginalName} numberOfLines={1}>
                        Orig: {item.originalName}
                      </Text>
                      <Text style={styles.fileMeta}>
                        {formatDateTime(item.createdAt)} • {formatFileSize(item.fileSize)}
                      </Text>
                      <Text style={styles.fileAuthor}>Enviado por: {item.authorName}</Text>
                    </View>
                    <View style={[styles.statusBadge, getStatusStyle(item.status)]}>
                      <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>

          {/* Upload */}
          <Text style={styles.sectionLabel}>Novo Envio</Text>

          <TouchableOpacity
            style={styles.dropzone}
            onPress={handlePickAndUpload}
            disabled={uploading}
          >
            <Ionicons
              name="cloud-upload-outline"
              size={36}
              color={Colors.textMuted}
              style={styles.uploadIcon}
            />
            <Text style={styles.dropzoneText}>
              {uploading ? 'Enviando arquivo...' : 'Toque aqui para selecionar o arquivo'}
            </Text>
            <Text style={styles.dropzoneSubtext}>Apenas arquivos .pdf e .docx são aceitos</Text>
          </TouchableOpacity>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.chatButton} onPress={onOpenChat}>
              <Ionicons
                name="chatbubbles-outline"
                size={18}
                color={Colors.primary}
                style={styles.chatIcon}
              />
              <Text style={styles.chatButtonText}>Abrir Chat da Equipe</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 20,
    maxHeight: '90%',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    paddingBottom: 12,
  },
  titleContainer: { flex: 1 },
  title: { fontSize: 20, fontWeight: 'bold', color: Colors.primary },
  subtitle: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  closeButton: { padding: 5 },
  sectionLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.textMuted,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  listContainer: {
    maxHeight: 250,
    minHeight: 120,
    marginBottom: 20,
    backgroundColor: Colors.cardBackground,
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  listContent: { paddingBottom: 10 },
  spinner: { marginVertical: 20 },
  emptyFiles: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 30,
  },
  emptyFilesText: { color: Colors.textLight, fontSize: 14 },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  fileIcon: { marginRight: 12 },
  fileInfo: { flex: 1, marginRight: 8 },
  fileName: { fontSize: 13, fontWeight: 'bold', color: Colors.textPrimary },
  fileOriginalName: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  fileMeta: { fontSize: 10, color: Colors.textLight, marginTop: 2 },
  fileAuthor: { fontSize: 10, fontWeight: '500', color: Colors.textMuted, marginTop: 1 },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: Colors.orange,
  },
  statusReviewed: { backgroundColor: Colors.blue },
  statusApproved: { backgroundColor: Colors.success },
  statusText: { color: Colors.white, fontSize: 9, fontWeight: 'bold' },
  dropzone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.textLight,
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.cardBackground,
    marginBottom: 20,
  },
  uploadIcon: { marginBottom: 6 },
  dropzoneText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: Colors.primary,
    marginTop: 4,
    textAlign: 'center',
  },
  dropzoneSubtext: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  actions: { flexDirection: 'row', justifyContent: 'center', marginTop: 5 },
  chatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: '100%',
  },
  chatIcon: { marginRight: 6 },
  chatButtonText: { color: Colors.primary, fontWeight: 'bold', fontSize: 14 },
});
