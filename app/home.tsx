import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
  FlatList,
  ActivityIndicator,
  Linking,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { AuthProvider } from "../src/services/auth.service";
import { Equipe, EquipeProvider } from "../src/services/equipe.service";
import { ArquivoService, Documento } from "../src/services/arquivo.service";

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function formatDateTime(isoString: string): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleDateString() + " às " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function HomeScreen() {
  const router = useRouter();
  const [nomeUsuario, setNomeUsuario] = useState("Carregando...");
  const [perfil, setPerfil] = useState("ALUNO");
  const [equipes, setEquipes] = useState<Equipe[]>([]);
  const [loadingEquipes, setLoadingEquipes] = useState(true);

  // Estados do Modal e Envio de Arquivos
  const [selectedEquipe, setSelectedEquipe] = useState<Equipe | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [arquivos, setArquivos] = useState<Documento[]>([]);
  const [loadingArquivos, setLoadingArquivos] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Escuta os arquivos da equipe selecionada em tempo real
  useEffect(() => {
    if (!selectedEquipe || !modalVisible) {
      setArquivos([]);
      return;
    }

    setLoadingArquivos(true);
    const unsubscribe = ArquivoService.ouvirArquivosDaEquipe(selectedEquipe.id, (docs) => {
      setArquivos(docs);
      setLoadingArquivos(false);
    });

    return () => unsubscribe();
  }, [selectedEquipe, modalVisible]);

  const handleSelecionarEEnviar = async () => {
    if (!selectedEquipe) return;
    
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) return;

      setEnviando(true);

      const res = await ArquivoService.enviarArquivo(
        selectedEquipe.id,
        selectedEquipe.nome,
        asset.uri,
        asset.name,
        asset.size || 0,
        arquivos.length
      );

      setEnviando(false);

      if (res.sucesso) {
        Alert.alert("✅ Sucesso", "Arquivo enviado com sucesso!");
      } else {
        Alert.alert("❌ Erro", res.erro || "Falha ao enviar arquivo. Tente novamente.");
      }
    } catch (err: any) {
      setEnviando(false);
      Alert.alert("❌ Erro", "Erro ao selecionar ou enviar arquivo: " + err.message);
    }
  };

  useEffect(() => {
    let unsubscribeEquipes: (() => void) | undefined;

    async function loadData() {
      const user = AuthProvider.getCurrentUser();

      if (!user) {
        setNomeUsuario("Usuário");
        setLoadingEquipes(false);
        return;
      }

      // 1. Busca o Perfil
      let profile;
      try {
        profile = await AuthProvider.getProfile(user.uid);
        if (profile) {
          // Redireciona admin que caiu na home
          if (profile.tipo_usuario === "admin") {
            router.replace("/admin");
            return;
          }
          setPerfil((profile.tipo_usuario || "aluno").toUpperCase());
        }
      } catch {
        setPerfil("ALUNO");
      }

      // 2. Configura Nome
      let nome = user.displayName || user.email?.split('@')[0] || "Usuário";
      nome = nome
        .split(' ')
        .map((palavra: string) => palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase())
        .join(' ');
      setNomeUsuario(nome);

      // 3. Ativa o ouvinte em Tempo Real para as equipes
      unsubscribeEquipes = await EquipeProvider.ouvirMinhasEquipes((minhasEquipes) => {
        setEquipes(minhasEquipes);
        setLoadingEquipes(false);
      });
    }

    loadData();

    // Limpeza ao sair da tela
    return () => {
      if (unsubscribeEquipes) {
        unsubscribeEquipes();
      }
    };
  }, [router]);


  const handleLogout = async () => {
    try {
      await AuthProvider.logout();
      router.replace("/");
    } catch (error: any) {
      Alert.alert("Erro ao sair", error.message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>

      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Olá, {nomeUsuario}! 👋</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{perfil}</Text>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Minhas Equipes</Text>

        {loadingEquipes ? (
          <Text style={styles.loadingText}>Carregando equipes...</Text>
        ) : equipes.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📂</Text>
            <Text style={styles.emptyText}>
              Você ainda não possui equipes vinculadas ao seu perfil de {perfil.toLowerCase()}.
            </Text>
          </View>
        ) : (
          equipes.map((equipe) => (
            <TouchableOpacity
              key={equipe.id}
              style={styles.equipeCard}
              onPress={() => {
                setSelectedEquipe(equipe);
                setModalVisible(true);
              }}
            >
              <Text style={styles.equipeNome}>{equipe.nome}</Text>
              <Text style={styles.equipeTema} numberOfLines={2}>{equipe.tema}</Text>
            </TouchableOpacity>
          ))
        )}

        {perfil === "ORIENTADOR" && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push("/criar-equipe")}
          >
            <Text style={styles.actionButtonText}>+ Criar Nova Equipe</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Sair do Sistema</Text>
        </TouchableOpacity>
      </View>

      {/* Modal de Gestão de Arquivos */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Text style={styles.modalTitle}>{selectedEquipe?.nome || "Equipe"}</Text>
                <Text style={styles.modalSubtitle}>Gestão de Arquivos e TCC</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#7F8C8D" />
              </TouchableOpacity>
            </View>

            {/* Histórico / Lista de Arquivos */}
            <Text style={styles.modalSectionTitle}>Histórico de Versões</Text>
            
            <View style={styles.listContainer}>
              {loadingArquivos ? (
                <ActivityIndicator color="#003366" size="large" style={{ marginVertical: 20 }} />
              ) : arquivos.length === 0 ? (
                <View style={styles.emptyFilesBox}>
                  <Text style={styles.emptyFilesText}>Nenhum arquivo enviado ainda.</Text>
                </View>
              ) : (
                <FlatList
                  data={arquivos}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.flatListContent}
                  renderItem={({ item }) => {
                    const isPdf = item.tipo === "pdf";
                    return (
                      <TouchableOpacity 
                        style={styles.fileCard}
                        onPress={() => {
                          if (item.url) {
                            Linking.openURL(item.url).catch((err) => {
                              Alert.alert("Erro", "Não foi possível abrir o link: " + err.message);
                            });
                          }
                        }}
                      >
                        {/* Ícone */}
                        <Ionicons 
                          name={isPdf ? "document-text" : "document"} 
                          size={32} 
                          color={isPdf ? "#E74C3C" : "#2980B9"} 
                          style={{ marginRight: 12 }}
                        />
                        {/* Info */}
                        <View style={styles.fileInfo}>
                          <Text style={styles.fileName} numberOfLines={1}>{item.nome}</Text>
                          <Text style={styles.fileOriginalName} numberOfLines={1}>Orig: {item.originalName}</Text>
                          <Text style={styles.fileMeta}>
                            {formatDateTime(item.criado_em)} • {formatSize(item.tamanho)}
                          </Text>
                          <Text style={styles.fileAuthor}>Enviado por: {item.nomeAutor}</Text>
                        </View>
                        {/* Status Badge */}
                        <View style={[
                          styles.statusBadge, 
                          item.status === "aprovado" && styles.statusAprovado,
                          item.status === "visualizado" && styles.statusVisualizado,
                        ]}>
                          <Text style={styles.statusText}>
                            {item.status.toUpperCase()}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  }}
                />
              )}
            </View>

            {/* Dropzone / Upload */}
            <Text style={styles.modalSectionTitle}>Novo Envio</Text>
            
            <TouchableOpacity 
              style={styles.dropzone}
              onPress={handleSelecionarEEnviar}
              disabled={enviando}
            >
              <Ionicons name="cloud-upload-outline" size={36} color="#7F8C8D" style={{ marginBottom: 6 }} />
              <Text style={styles.dropzoneText}>
                {enviando ? "Enviando arquivo..." : "Toque aqui para selecionar o arquivo"}
              </Text>
              <Text style={styles.dropzoneSubtext}>Apenas arquivos .pdf e .docx são aceitos</Text>
            </TouchableOpacity>

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.btnChat} 
                onPress={() => {
                  setModalVisible(false);
                  if (selectedEquipe) {
                    router.push(`/equipe/${selectedEquipe.id}`);
                  }
                }}
              >
                <Ionicons name="chatbubbles-outline" size={18} color="#003366" style={{ marginRight: 6 }} />
                <Text style={styles.btnChatText}>Abrir Chat da Equipe</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F6F8",
  },
  header: {
    backgroundColor: "#003366",
    paddingHorizontal: 25,
    paddingTop: 40,
    paddingBottom: 30,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  greeting: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  roleBadge: {
    backgroundColor: "#27AE60",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 15,
    alignSelf: "flex-start",
  },
  roleText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 12,
    letterSpacing: 1,
  },
  content: {
    flex: 1,
    padding: 25,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#003366",
    marginBottom: 15,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    padding: 30,
    borderRadius: 15,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E0E0E0",
    borderStyle: "dashed",
    marginBottom: 20,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyText: {
    color: "#7F8C8D",
    textAlign: "center",
    fontSize: 15,
    lineHeight: 22,
  },
  loadingText: {
    textAlign: "center",
    color: "#7F8C8D",
    marginTop: 20,
    fontSize: 16,
  },
  equipeCard: {
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
    borderLeftWidth: 5,
    borderLeftColor: "#27AE60",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  equipeNome: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#003366",
    marginBottom: 5,
  },
  equipeTema: {
    fontSize: 14,
    color: "#7F8C8D",
  },
  actionButton: {
    backgroundColor: "#003366",
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    elevation: 3,
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
  footer: {
    padding: 20,
    paddingBottom: 40,
    alignItems: "center",
  },
  logoutButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  logoutText: {
    color: "#E74C3C",
    fontWeight: "bold",
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    maxHeight: "90%",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#ECEFF1",
    paddingBottom: 12,
  },
  modalTitleContainer: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#003366",
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#7F8C8D",
    marginTop: 2,
  },
  closeButton: {
    padding: 5,
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#7F8C8D",
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  listContainer: {
    maxHeight: 250,
    minHeight: 120,
    marginBottom: 20,
    backgroundColor: "#F8F9FA",
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: "#ECEFF1",
  },
  flatListContent: {
    paddingBottom: 10,
  },
  emptyFilesBox: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 30,
  },
  emptyFilesText: {
    color: "#95A5A6",
    fontSize: 14,
  },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#ECEFF1",
  },
  fileInfo: {
    flex: 1,
    marginRight: 8,
  },
  fileName: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#2C3E50",
  },
  fileOriginalName: {
    fontSize: 11,
    color: "#7F8C8D",
    marginTop: 1,
  },
  fileMeta: {
    fontSize: 10,
    color: "#BDC3C7",
    marginTop: 2,
  },
  fileAuthor: {
    fontSize: 10,
    fontWeight: "500",
    color: "#7F8C8D",
    marginTop: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#F39C12",
  },
  statusVisualizado: {
    backgroundColor: "#2980B9",
  },
  statusAprovado: {
    backgroundColor: "#27AE60",
  },
  statusText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "bold",
  },
  dropzone: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#BDC3C7",
    borderRadius: 10,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8F9FA",
    marginBottom: 20,
  },
  dropzoneText: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#003366",
    marginTop: 4,
    textAlign: "center",
  },
  dropzoneSubtext: {
    fontSize: 11,
    color: "#7F8C8D",
    marginTop: 2,
    textAlign: "center",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 5,
  },
  btnChat: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#003366",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: "100%",
  },
  btnChatText: {
    color: "#003366",
    fontWeight: "bold",
    fontSize: 14,
  },
});