import { deleteApp, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db, firebaseConfig } from "../../lib/firebase";

export type Role = "aluno" | "orientador" | "admin";

export interface UserProfile {
  id: string;
  email: string;
  tipo_usuario: Role;
  nome_completo: string;
  isOnline?: boolean;
  lastSeen?: any; // Firestore Timestamp
}

export const AuthProvider = {
  /**
   * Realiza login e marca o usuário como online no Firestore.
   */
  login: async (email: string, senha: string) => {
    const credential = await signInWithEmailAndPassword(
      auth,
      email.toLowerCase().trim(),
      senha,
    );
    const user = credential.user;

    // Marca como online
    await updateDoc(doc(db, "usuarios", user.uid), {
      isOnline: true,
      lastSeen: serverTimestamp(),
    }).catch(() => {}); // Ignora erro caso o doc ainda não exista

    return user;
  },

  /**
   * Cria um novo usuário (aluno ou orientador) mantendo o admin autenticado.
   * Usa um app Firebase secundário temporário para que a sessão do admin
   * não seja substituída pelo novo usuário.
   */
  registerUser: async (
    nome: string,
    email: string,
    senha: string,
    tipo: Exclude<Role, "admin">,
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
        senha,
      );
      const newUser = credential.user;

      await updateProfile(newUser, { displayName: nome });

      await setDoc(doc(db, "usuarios", newUser.uid), {
        nome_completo: nome,
        email: email.toLowerCase().trim(),
        tipo_usuario: tipo,
        isOnline: false,
        lastSeen: null,
        criado_em: new Date().toISOString(),
      });

      await signOut(secondaryAuth);
      return { sucesso: true };
    } catch (error: any) {
      let mensagem = "Erro ao criar usuário.";
      if (error.code === "auth/email-already-in-use") {
        mensagem = "Este e-mail já está cadastrado.";
      } else if (error.code === "auth/weak-password") {
        mensagem = "A senha deve ter pelo menos 6 caracteres.";
      } else if (error.code === "auth/invalid-email") {
        mensagem = "O e-mail informado é inválido.";
      }
      return { sucesso: false, erro: mensagem };
    } finally {
      await deleteApp(secondaryApp);
    }
  },

  /**
   * Realiza logout e marca o usuário como offline no Firestore.
   */
  logout: async () => {
    const user = auth.currentUser;
    if (user) {
      await updateDoc(doc(db, "usuarios", user.uid), {
        isOnline: false,
        lastSeen: serverTimestamp(),
      }).catch(() => {});
    }
    await signOut(auth);
  },

  getProfile: async (uid: string): Promise<UserProfile | null> => {
    try {
      const docRef = doc(db, "usuarios", uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        return {
          id: uid,
          email: data.email,
          tipo_usuario: data.tipo_usuario as Role,
          nome_completo: data.nome_completo,
          isOnline: data.isOnline ?? false,
          lastSeen: data.lastSeen ?? null,
        };
      }
      return null;
    } catch (error) {
      console.error("Erro ao obter perfil:", error);
      return null;
    }
  },

  /**
   * Listener em tempo real de todos os usuários (exceto admins).
   * Retorna a função de cancelamento do listener.
   */
  listenToAllUsers: (callback: (users: UserProfile[]) => void) => {
    const q = query(collection(db, "usuarios"), orderBy("nome_completo"));
    return onSnapshot(q, (snapshot) => {
      const users: UserProfile[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          email: data.email,
          tipo_usuario: data.tipo_usuario as Role,
          nome_completo: data.nome_completo,
          isOnline: data.isOnline ?? false,
          lastSeen: data.lastSeen ?? null,
        };
      });
      callback(users);
    });
  },

  /**
   * Atualiza campos editáveis de um usuário no Firestore.
   */
  updateUser: async (
    uid: string,
    data: Partial<Pick<UserProfile, "nome_completo" | "email" | "tipo_usuario">>,
  ) => {
    try {
      await updateDoc(doc(db, "usuarios", uid), { ...data });
      return { sucesso: true };
    } catch (error) {
      console.error("Erro ao atualizar usuário:", error);
      return { sucesso: false, erro: "Erro ao salvar as alterações." };
    }
  },

  /**
   * Remove o documento do usuário do Firestore.
   * Nota: a conta no Firebase Auth permanece — apenas o perfil é removido.
   */
  deleteUser: async (uid: string) => {
    try {
      await deleteDoc(doc(db, "usuarios", uid));
      return { sucesso: true };
    } catch (error) {
      console.error("Erro ao deletar usuário:", error);
      return { sucesso: false, erro: "Erro ao remover o usuário." };
    }
  },

  getCurrentUser: () => {
    return auth.currentUser;
  },
};
