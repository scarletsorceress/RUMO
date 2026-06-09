import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { initializeApp, deleteApp } from "firebase/app";
import { collection, doc, getDoc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import { auth, db, firebaseConfig } from "../../lib/firebase";

export type Role = "aluno" | "orientador" | "admin";

export interface UserProfile {
  id: string;
  email: string;
  tipo_usuario: Role;
  nome_completo: string;
}

export const AuthProvider = {
  login: async (email: string, senha: string) => {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email.toLowerCase().trim(),
      senha,
    );
    return userCredential.user;
  },

  /**
   * Cria um novo usuário (aluno ou orientador) mantendo o admin autenticado.
   * Usa um app Firebase secundário temporário para que a sessão do admin
   * não seja substituída pelo novo usuário.
   */
  registerUser: async (nome: string, email: string, senha: string, tipo: Exclude<Role, "admin">) => {
    const secondaryApp = initializeApp(firebaseConfig, `user-creation-${Date.now()}`);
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

  logout: async () => {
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
        };
      }
      return null;
    } catch (error) {
      console.error("Erro ao obter perfil:", error);
      return null;
    }
  },

  getAllUsers: async (): Promise<UserProfile[]> => {
    try {
      const q = query(collection(db, "usuarios"), orderBy("nome_completo"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          email: data.email,
          tipo_usuario: data.tipo_usuario as Role,
          nome_completo: data.nome_completo,
        };
      });
    } catch (error) {
      console.error("Erro ao listar usuários:", error);
      return [];
    }
  },

  getCurrentUser: () => {
    return auth.currentUser;
  },
};
