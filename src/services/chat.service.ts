import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Message } from '../types';
import { AuthService } from './auth.service';

export const ChatService = {
  /** Sends a message to the team's chat subcollection. */
  sendMessage: async (teamId: string, text: string): Promise<boolean> => {
    try {
      const user = AuthService.getCurrentUser();
      if (!user) return false;

      const profile = await AuthService.getProfile(user.uid);
      if (!profile) return false;

      await addDoc(collection(db, `equipes/${teamId}/mensagens`), {
        texto: text,
        idAutor: user.uid,
        nomeAutor: profile.fullName,
        criadoEm: serverTimestamp(),
      });

      return true;
    } catch (error) {
      console.error('Error sending message:', error);
      return false;
    }
  },

  /**
   * Real-time listener for a team's messages, ordered chronologically.
   * Returns the unsubscribe function.
   */
  listenToMessages: (
    teamId: string,
    callback: (messages: Message[]) => void,
  ) => {
    const q = query(
      collection(db, `equipes/${teamId}/mensagens`),
      orderBy('criadoEm', 'asc'),
    );

    return onSnapshot(q, (snapshot) => {
      const messages: Message[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          text: data.texto,
          authorId: data.idAutor,
          authorName: data.nomeAutor,
          createdAt: data.criadoEm?.toDate() || new Date(),
        };
      });
      callback(messages);
    });
  },
};
