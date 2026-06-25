import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Team } from '../types';
import { AuthService } from './auth.service';

/** Maps a raw Firestore document to a typed Team. */
function mapDocToTeam(id: string, data: any): Team {
  return {
    id,
    name: data.nome,
    topic: data.tema,
    advisorId: data.idOrientador,
    studentEmails: data.emailsAlunos || [],
  };
}

export const TeamService = {
  /**
   * Creates a new team. Only advisors are allowed to perform this action.
   * Validates that no advisor email is included in the student list.
   */
  create: async (
    name: string,
    topic: string,
    studentEmailsStr: string,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const user = AuthService.getCurrentUser();
      if (!user) return { success: false, error: 'Usuário não autenticado.' };

      const profile = await AuthService.getProfile(user.uid);
      if (!profile || profile.role !== 'orientador') {
        return { success: false, error: 'Apenas orientadores podem criar equipes.' };
      }

      const studentEmails = studentEmailsStr
        .split(',')
        .map((email) => email.toLowerCase().trim())
        .filter((email) => email.length > 0);

      // Ensure no advisor email is listed as a student
      if (studentEmails.length > 0) {
        const chunk = studentEmails.slice(0, 10); // Firestore 'in' limit is 10
        const snapshot = await getDocs(
          query(collection(db, 'usuarios'), where('email', 'in', chunk)),
        );
        for (const docSnap of snapshot.docs) {
          if (docSnap.data().tipo_usuario === 'orientador') {
            return {
              success: false,
              error: 'Não é permitido adicionar outro orientador à equipe.',
            };
          }
        }
      }

      await addDoc(collection(db, 'equipes'), {
        nome: name,
        tema: topic,
        idOrientador: user.uid,
        emailsAlunos: studentEmails,
        criado_em: new Date().toISOString(),
      });

      return { success: true };
    } catch (error) {
      console.error('Error creating team:', error);
      return { success: false, error: 'Erro interno ao conectar ao banco de dados.' };
    }
  },

  /**
   * Real-time listener for the current user's teams.
   * Returns the unsubscribe function.
   */
  listenToMyTeams: async (callback: (teams: Team[]) => void) => {
    const user = AuthService.getCurrentUser();
    if (!user || !user.email) return () => {};

    const profile = await AuthService.getProfile(user.uid);
    if (!profile) return () => {};

    const teamsRef = collection(db, 'equipes');
    const q =
      profile.role === 'orientador'
        ? query(teamsRef, where('idOrientador', '==', user.uid))
        : query(teamsRef, where('emailsAlunos', 'array-contains', user.email!));

    return onSnapshot(q, (snapshot) => {
      const teams = snapshot.docs.map((docSnap) =>
        mapDocToTeam(docSnap.id, docSnap.data()),
      );
      callback(teams);
    });
  },

  /** Fetches a single team by its Firestore document ID. */
  getTeamById: async (id: string): Promise<Team | null> => {
    try {
      const docSnap = await getDoc(doc(db, 'equipes', id));
      if (docSnap.exists()) {
        return mapDocToTeam(docSnap.id, docSnap.data());
      }
      return null;
    } catch (error) {
      console.error('Error fetching team:', error);
      return null;
    }
  },
};
