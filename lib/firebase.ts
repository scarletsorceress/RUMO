import { initializeApp } from "firebase/app";
import { initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Configuração do Firebase
export const firebaseConfig = {
  apiKey: "AIzaSyAML2mpLPcDJBlFSwgo38A29B2NIhUjZyE",
  authDomain: "rumo-69140.firebaseapp.com",
  projectId: "rumo-69140",
  storageBucket: "rumo-69140.appspot.com",
  messagingSenderId: "792365190957",
  appId: "1:792365190957:web:aeba41492e9b49cd650da4",
  measurementId: "G-B7YLP9BBE9"
};

// Inicializa o Firebase
const app = initializeApp(firebaseConfig);

// Auth para iOS/Android — persistência gerenciada automaticamente pelo Firebase v12
// Para web, Metro usa automaticamente firebase.web.ts
export const auth = initializeAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

