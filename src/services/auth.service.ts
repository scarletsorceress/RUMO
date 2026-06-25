import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, firebaseConfig } from '../../lib/firebase';
import { Role, UserProfile } from '../types';

/** Maps a raw Firestore document to a typed UserProfile. */
function mapDocToProfile(id: string, data: any): UserProfile {
  return {
    id,
    email: data.email,
    role: data.tipo_usuario as Role,
    fullName: data.nome_completo,
    isOnline: data.isOnline ?? false,
    lastSeen: data.lastSeen ?? null,
    isActive: data.isActive ?? true,
  };
}

export const AuthService = {
  /**
   * Signs in the user and marks them as online in Firestore.
   */
  login: async (email: string, password: string) => {
    const credential = await signInWithEmailAndPassword(
      auth,
      email.toLowerCase().trim(),
      password,
    );
    const user = credential.user;

    // Block deactivated accounts before marking them online
    const profile = await getDoc(doc(db, 'usuarios', user.uid));
    if (profile.exists() && profile.data().isActive === false) {
      await signOut(auth);
      throw new Error('ACCOUNT_DEACTIVATED');
    }

    await updateDoc(doc(db, 'usuarios', user.uid), {
      isOnline: true,
      lastSeen: serverTimestamp(),
    }).catch(() => {});

    return user;
  },

  /**
   * Creates a new user (student or advisor) while keeping the admin session active.
   * Uses a temporary secondary Firebase app so the admin's session is not replaced.
   */
  registerUser: async (
    fullName: string,
    email: string,
    password: string,
    role: Exclude<Role, 'admin'>,
  ) => {
    const secondaryApp = initializeApp(
      firebaseConfig,
      `user-creation-${Date.now()}`,
    );
    const secondaryAuth = getAuth(secondaryApp);

    try {
      const credential = await createUserWithEmailAndPassword(
        secondaryAuth,
        email.toLowerCase().trim(),
        password,
      );
      const newUser = credential.user;

      await updateProfile(newUser, { displayName: fullName });

      await setDoc(doc(db, 'usuarios', newUser.uid), {
        nome_completo: fullName,
        email: email.toLowerCase().trim(),
        tipo_usuario: role,
        isOnline: false,
        lastSeen: null,
        criado_em: new Date().toISOString(),
      });

      await signOut(secondaryAuth);
      return { success: true };
    } catch (error: any) {
      let message = 'Erro ao criar usuário.';
      if (error.code === 'auth/email-already-in-use') {
        message = 'Este e-mail já está cadastrado.';
      } else if (error.code === 'auth/weak-password') {
        message = 'A senha deve ter pelo menos 6 caracteres.';
      } else if (error.code === 'auth/invalid-email') {
        message = 'O e-mail informado é inválido.';
      }
      return { success: false, error: message };
    } finally {
      await deleteApp(secondaryApp);
    }
  },

  /**
   * Signs out the user and marks them as offline in Firestore.
   */
  logout: async () => {
    const user = auth.currentUser;
    if (user) {
      await updateDoc(doc(db, 'usuarios', user.uid), {
        isOnline: false,
        lastSeen: serverTimestamp(),
      }).catch(() => {});
    }
    await signOut(auth);
  },

  getProfile: async (uid: string): Promise<UserProfile | null> => {
    try {
      const docSnap = await getDoc(doc(db, 'usuarios', uid));
      if (docSnap.exists()) {
        return mapDocToProfile(uid, docSnap.data());
      }
      return null;
    } catch (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
  },

  /**
   * Real-time listener for all users. Returns the unsubscribe function.
   */
  listenToAllUsers: (callback: (users: UserProfile[]) => void) => {
    const q = query(collection(db, 'usuarios'), orderBy('nome_completo'));
    return onSnapshot(q, (snapshot) => {
      const users: UserProfile[] = snapshot.docs.map((docSnap) =>
        mapDocToProfile(docSnap.id, docSnap.data()),
      );
      callback(users);
    });
  },

  /**
   * Updates editable fields of a user in Firestore.
   * Maps English field names back to the Firestore schema.
   */
  updateUser: async (
    uid: string,
    data: { fullName?: string; email?: string; role?: Role },
  ) => {
    try {
      const firestoreData: Record<string, any> = {};
      if (data.fullName !== undefined) firestoreData.nome_completo = data.fullName;
      if (data.email !== undefined) firestoreData.email = data.email;
      if (data.role !== undefined) firestoreData.tipo_usuario = data.role;

      await updateDoc(doc(db, 'usuarios', uid), firestoreData);
      return { success: true };
    } catch (error) {
      console.error('Error updating user:', error);
      return { success: false, error: 'Erro ao salvar as alterações.' };
    }
  },

  /**
   * Deactivates a user by setting isActive: false in Firestore.
   *
   * We intentionally do NOT delete the Firebase Auth account here because
   * the client SDK cannot delete other users' Auth accounts — only the
   * Firebase Admin SDK (server-side) can do that. Hard-deleting the Firestore
   * document while leaving the Auth account would permanently block re-creation
   * of the same email address. Soft-delete avoids this problem and also
   * preserves data integrity (messages, files, etc. keep a valid author reference).
   */
  deactivateUser: async (uid: string) => {
    try {
      await updateDoc(doc(db, 'usuarios', uid), {
        isActive: false,
        isOnline: false,
      });
      return { success: true };
    } catch (error) {
      console.error('Error deactivating user:', error);
      return { success: false, error: 'Erro ao desativar o usuário.' };
    }
  },

  /**
   * Reactivates a soft-deleted user.
   */
  reactivateUser: async (uid: string) => {
    try {
      await updateDoc(doc(db, 'usuarios', uid), {
        isActive: true,
      });
      return { success: true };
    } catch (error) {
      console.error('Error reactivating user:', error);
      return { success: false, error: 'Erro ao reativar o usuário.' };
    }
  },

  getCurrentUser: () => auth.currentUser,
};
