import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FileManagerModal } from '../components/FileManagerModal';
import { Colors } from '../constants/colors';
import { AuthService } from '../src/services/auth.service';
import { TeamService } from '../src/services/team.service';
import { Team } from '../src/types';
import { capitalizeWords } from '../src/utils/formatters';

export default function HomeScreen() {
  const router = useRouter();
  const [userName, setUserName] = useState('Carregando...');
  const [userRole, setUserRole] = useState('ALUNO');
  const [teams, setTeams] = useState<Team[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(true);

  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    let unsubscribeTeams: (() => void) | undefined;

    async function loadData() {
      const user = AuthService.getCurrentUser();

      if (!user) {
        setUserName('Usuário');
        setLoadingTeams(false);
        return;
      }

      try {
        const profile = await AuthService.getProfile(user.uid);
        if (profile) {
          if (profile.role === 'admin') {
            router.replace('/admin');
            return;
          }
          setUserRole((profile.role || 'aluno').toUpperCase());
        }
      } catch {
        setUserRole('ALUNO');
      }

      const rawName = user.displayName || user.email?.split('@')[0] || 'Usuário';
      setUserName(capitalizeWords(rawName));

      unsubscribeTeams = await TeamService.listenToMyTeams((myTeams) => {
        setTeams(myTeams);
        setLoadingTeams(false);
      });
    }

    loadData();

    return () => {
      unsubscribeTeams?.();
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      await AuthService.logout();
      router.replace('/');
    } catch (error: any) {
      Alert.alert('Erro ao sair', error.message);
    }
  };

  const openTeamModal = (team: Team) => {
    setSelectedTeam(team);
    setModalVisible(true);
  };

  const closeModal = () => setModalVisible(false);

  const openTeamChat = () => {
    closeModal();
    if (selectedTeam) router.push(`/equipe/${selectedTeam.id}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Olá, {userName}! 👋</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{userRole}</Text>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Minhas Equipes</Text>

        {loadingTeams ? (
          <Text style={styles.loadingText}>Carregando equipes...</Text>
        ) : teams.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>📂</Text>
            <Text style={styles.emptyText}>
              Você ainda não possui equipes vinculadas ao seu perfil de{' '}
              {userRole.toLowerCase()}.
            </Text>
          </View>
        ) : (
          teams.map((team) => (
            <TouchableOpacity
              key={team.id}
              style={styles.teamCard}
              onPress={() => openTeamModal(team)}
            >
              <Text style={styles.teamName}>{team.name}</Text>
              <Text style={styles.teamTopic} numberOfLines={2}>{team.topic}</Text>
            </TouchableOpacity>
          ))
        )}

        {userRole === 'ORIENTADOR' && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/criar-equipe')}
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

      <FileManagerModal
        visible={modalVisible}
        team={selectedTeam}
        onClose={closeModal}
        onOpenChat={openTeamChat}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 25,
    paddingTop: 40,
    paddingBottom: 30,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  greeting: { fontSize: 24, fontWeight: 'bold', color: Colors.white, marginBottom: 8 },
  roleBadge: {
    backgroundColor: Colors.success,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 15,
    alignSelf: 'flex-start',
  },
  roleText: { color: Colors.white, fontWeight: 'bold', fontSize: 12, letterSpacing: 1 },
  content: { flex: 1, padding: 25 },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: Colors.primary, marginBottom: 15 },
  emptyCard: {
    backgroundColor: Colors.white,
    padding: 30,
    borderRadius: 15,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    marginBottom: 20,
  },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyText: { color: Colors.textMuted, textAlign: 'center', fontSize: 15, lineHeight: 22 },
  loadingText: { textAlign: 'center', color: Colors.textMuted, marginTop: 20, fontSize: 16 },
  teamCard: {
    backgroundColor: Colors.white,
    padding: 20,
    borderRadius: 12,
    marginBottom: 15,
    borderLeftWidth: 5,
    borderLeftColor: Colors.success,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  teamName: { fontSize: 18, fontWeight: 'bold', color: Colors.primary, marginBottom: 5 },
  teamTopic: { fontSize: 14, color: Colors.textMuted },
  actionButton: {
    backgroundColor: Colors.primary,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    elevation: 3,
  },
  actionButtonText: { color: Colors.white, fontWeight: 'bold', fontSize: 16 },
  footer: { padding: 20, paddingBottom: 40, alignItems: 'center' },
  logoutButton: { paddingVertical: 10, paddingHorizontal: 20 },
  logoutText: { color: Colors.danger, fontWeight: 'bold', fontSize: 16 },
});