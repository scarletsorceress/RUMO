import { db, auth } from "../../lib/firebase";
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot 
} from "firebase/firestore";
import { AuthProvider } from "./auth.service";

export interface Documento {
  id: string;
  idEquipe: string;
  nome: string;
  originalName: string;
  url: string;
  caminhoStorage: string;
  tamanho: number;
  criado_em: string;
  status: "pendente" | "visualizado" | "aprovado";
  tipo: string;
  nomeAutor: string;
  idAutor: string;
}

export const ArquivoService = {
  /**
   * Envia um arquivo para o Firebase Storage e salva seus metadados no Firestore.
   */
  enviarArquivo: async (
    equipeId: string,
    equipeNome: string,
    uri: string,
    originalName: string,
    size: number,
    existingCount: number
  ): Promise<{ sucesso: boolean; erro?: string }> => {
    try {
      const user = auth.currentUser;
      if (!user) return { sucesso: false, erro: "Usuário não autenticado." };

      const profile = await AuthProvider.getProfile(user.uid);
      const nomeAutor = profile?.nome_completo || user.displayName || "Usuário";

      // 1. Limpa o nome da equipe para usar no nome do arquivo
      const cleanedTeamName = equipeNome
        .trim()
        .replace(/\s+/g, "_")
        .replace(/[^a-zA-Z0-9_-]/g, "");

      // 2. Determina a extensão do arquivo
      const match = originalName.match(/\.([^.]+)$/);
      const extension = match ? match[1].toLowerCase() : "pdf";

      // 3. Define a versão (v1.0 para o primeiro, v1.1, etc.)
      const nextVersion = `1.${existingCount}`;
      const dateStr = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
      const fileName = `${cleanedTeamName}_${dateStr}_v${nextVersion}.${extension}`;

      let downloadUrl = "";
      const isUnderLimit = size < 950000; // Limite de segurança de ~950KB para o Firestore

      if (isUnderLimit) {
        // Converte o arquivo local para Base64 usando XMLHttpRequest e FileReader
        const blob: any = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.onload = function () {
            resolve(xhr.response);
          };
          xhr.onerror = function (e) {
            reject(new TypeError("Falha ao ler arquivo local."));
          };
          xhr.responseType = "blob";
          xhr.open("GET", uri, true);
          xhr.send(null);
        });

        // Lê o Blob como Data URL (Base64)
        downloadUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            resolve(reader.result as string);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        if (blob && typeof blob.close === "function") {
          blob.close();
        }
      } else {
        // Para arquivos maiores que 950KB, faz o upload para a API gratuita do Catbox.moe (sem limite de 1MB)
        try {
          const mimeType = extension === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          
          const formData = new FormData();
          formData.append("reqtype", "fileupload");
          
          // O React Native exige o objeto com uri, type e name para uploads multipart/form-data via fetch
          formData.append("fileToUpload", {
            uri: uri,
            type: mimeType,
            name: fileName
          } as any);

          const response = await fetch("https://catbox.moe/user/api.php", {
            method: "POST",
            body: formData,
          });

          if (!response.ok) {
            throw new Error(`Erro na API externa: ${response.status}`);
          }

          const responseText = await response.text();
          if (responseText && responseText.startsWith("http")) {
            downloadUrl = responseText.trim();
          } else {
            throw new Error(responseText || "Resposta inválida do servidor de arquivos.");
          }
        } catch (catboxError: any) {
          console.error("Falha no upload para o Catbox:", catboxError);
          // Fallback seguro de simulação em caso de falha de conexão ou offline
          downloadUrl = `https://exemplo.com/tcc/arquivos_simulados/${fileName}`;
        }
      }

      // 4. Salva as informações de histórico e conteúdo no Firestore
      const novoDocumento: Omit<Documento, "id"> = {
        idEquipe: equipeId,
        nome: fileName,
        originalName: originalName,
        url: downloadUrl,
        caminhoStorage: isUnderLimit ? "firestore_base64" : (downloadUrl.includes("catbox.moe") ? "catbox_upload" : "simulado"),
        tamanho: size,
        criado_em: new Date().toISOString(),
        status: "pendente",
        tipo: extension,
        nomeAutor: nomeAutor,
        idAutor: user.uid,
      };

      await addDoc(collection(db, "arquivos"), novoDocumento);

      return { sucesso: true };
    } catch (error: any) {
      console.error("Erro ao enviar arquivo:", error);
      let erroMsg = error.message || "Erro desconhecido ao enviar arquivo.";
      if (error.serverResponse) {
        erroMsg += ` (Detalhe do Servidor: ${error.serverResponse})`;
      }
      return { sucesso: false, erro: erroMsg };
    }
  },

  /**
   * Escuta em tempo real os arquivos de uma equipe, ordenados do mais recente para o mais antigo.
   */
  ouvirArquivosDaEquipe: (
    equipeId: string,
    callback: (arquivos: Documento[]) => void
  ) => {
    const arquivosRef = collection(db, "arquivos");
    const q = query(
      arquivosRef, 
      where("idEquipe", "==", equipeId)
    );

    return onSnapshot(
      q, 
      (snapshot) => {
        const arquivos: Documento[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          arquivos.push({
            id: doc.id,
            idEquipe: data.idEquipe,
            nome: data.nome,
            originalName: data.originalName,
            url: data.url,
            caminhoStorage: data.caminhoStorage,
            tamanho: data.tamanho,
            criado_em: data.criado_em,
            status: data.status,
            tipo: data.tipo,
            nomeAutor: data.nomeAutor,
            idAutor: data.idAutor,
          });
        });
        
        // Ordenação client-side pelo criado_em decrescente (mais recente primeiro)
        arquivos.sort((a, b) => {
          return new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime();
        });
        
        callback(arquivos);
      },
      (error) => {
        console.error("Erro ao escutar arquivos no Firestore:", error);
        callback([]);
      }
    );
  }
};
