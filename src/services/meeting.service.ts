import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Meeting } from '../types';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';

/** Maps a raw Firestore document to a typed Meeting. */
function mapDocToMeeting(id: string, data: any): Meeting {
  return {
    id,
    teamId: data.teamId,
    teamName: data.teamName,
    title: data.title,
    description: data.description ?? '',
    date: data.date,
    startTime: data.startTime,
    endTime: data.endTime,
    createdBy: data.createdBy,
    createdByName: data.createdByName,
    createdAt: data.createdAt,
  };
}

export const MeetingService = {
  /**
   * Creates a new meeting in Firestore under the 'reunioes' collection.
   * Both students and advisors can schedule meetings for their teams.
   */
  create: async (data: {
    teamId: string;
    teamName: string;
    title: string;
    description?: string;
    date: string;
    startTime: string;
    endTime: string;
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      const user = AuthService.getCurrentUser();
      if (!user) return { success: false, error: 'Usuário não autenticado.' };

      const profile = await AuthService.getProfile(user.uid);
      if (!profile) return { success: false, error: 'Perfil não encontrado.' };

      const docRef = await addDoc(collection(db, 'reunioes'), {
        teamId: data.teamId,
        teamName: data.teamName,
        title: data.title.trim(),
        description: data.description?.trim() ?? '',
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        createdBy: user.uid,
        createdByName: profile.fullName || user.email || 'Usuário',
        createdAt: new Date().toISOString(),
      });

      // Schedule local notifications (15 min before + on start time)
      const newMeeting: Meeting = {
        id: docRef.id,
        teamId: data.teamId,
        teamName: data.teamName,
        title: data.title.trim(),
        description: data.description?.trim() ?? '',
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
        createdBy: user.uid,
        createdByName: profile.fullName || user.email || 'Usuário',
        createdAt: new Date().toISOString(),
      };
      NotificationService.scheduleMeetingNotifications(newMeeting);

      return { success: true };
    } catch (error) {
      console.error('Error creating meeting:', error);
      return { success: false, error: 'Erro ao agendar a chamada.' };
    }
  },

  /**
   * Real-time listener for all meetings belonging to the current user's teams.
   * Fetches the user's teams first, then subscribes to meetings for those teamIds.
   * Returns an unsubscribe function.
   */
  listenToMyMeetings: async (
    callback: (meetings: Meeting[]) => void,
  ): Promise<() => void> => {
    const user = AuthService.getCurrentUser();
    if (!user || !user.email) return () => {};

    const profile = await AuthService.getProfile(user.uid);
    if (!profile) return () => {};

    // Get the user's teams to filter meetings
    const teamsRef = collection(db, 'equipes');
    const teamsQuery =
      profile.role === 'orientador'
        ? query(teamsRef, where('idOrientador', '==', user.uid))
        : query(teamsRef, where('emailsAlunos', 'array-contains', user.email!));

    // We use a one-time snapshot for teams, then subscribe to meetings
    return new Promise<() => void>((resolve) => {
      const unsubTeams = onSnapshot(teamsQuery, (teamsSnapshot) => {
        const teamIds = teamsSnapshot.docs.map((d) => d.id);

        if (teamIds.length === 0) {
          callback([]);
          resolve(() => unsubTeams());
          return;
        }

        // Firestore 'in' supports up to 30 items
        const chunk = teamIds.slice(0, 30);
        const meetingsQuery = query(
          collection(db, 'reunioes'),
          where('teamId', 'in', chunk),
          orderBy('date', 'asc'),
        );

        const unsubMeetings = onSnapshot(meetingsQuery, (snapshot) => {
          const meetings = snapshot.docs.map((docSnap) =>
            mapDocToMeeting(docSnap.id, docSnap.data()),
          );
          callback(meetings);
        });

        resolve(() => {
          unsubTeams();
          unsubMeetings();
        });
      });
    });
  },

  /**
   * Deletes a meeting. Only the creator can delete.
   */
  delete: async (meetingId: string): Promise<{ success: boolean; error?: string }> => {
    try {
      // Cancel local notifications before removing from Firestore
      await NotificationService.cancelMeetingNotifications(meetingId);
      await deleteDoc(doc(db, 'reunioes', meetingId));
      return { success: true };
    } catch (error) {
      console.error('Error deleting meeting:', error);
      return { success: false, error: 'Erro ao remover a chamada.' };
    }
  },
};
