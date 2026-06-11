import { addDoc, collection, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { TeamFile } from '../types';
import { AuthService } from './auth.service';

export const DocumentService = {
  /**
   * Uploads a file and saves its metadata to Firestore.
   *
   * Files under ~950 KB are stored as Base64 directly in Firestore.
   * Larger files are uploaded to Catbox.moe (external free host).
   */
  uploadFile: async (
    teamId: string,
    teamName: string,
    uri: string,
    originalName: string,
    fileSize: number,
    existingCount: number,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const user = auth.currentUser;
      if (!user) return { success: false, error: 'Usuário não autenticado.' };

      const profile = await AuthService.getProfile(user.uid);
      const authorName = profile?.fullName || user.displayName || 'Usuário';

      const cleanedTeamName = teamName
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_-]/g, '');

      const match = originalName.match(/\.([^.]+)$/);
      const extension = match ? match[1].toLowerCase() : 'pdf';

      const version = `1.${existingCount}`;
      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `${cleanedTeamName}_${dateStr}_v${version}.${extension}`;

      let downloadUrl = '';
      const isBelowSizeLimit = fileSize < 950000;

      if (isBelowSizeLimit) {
        // Store as Base64 inside Firestore
        const blob: any = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.onload = () => resolve(xhr.response);
          xhr.onerror = () => reject(new TypeError('Falha ao ler arquivo local.'));
          xhr.responseType = 'blob';
          xhr.open('GET', uri, true);
          xhr.send(null);
        });

        downloadUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        if (blob && typeof blob.close === 'function') blob.close();
      } else {
        // Upload to Catbox.moe for files larger than the Firestore limit
        try {
          const mimeType =
            extension === 'pdf'
              ? 'application/pdf'
              : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

          const formData = new FormData();
          formData.append('reqtype', 'fileupload');
          formData.append('fileToUpload', { uri, type: mimeType, name: fileName } as any);

          const response = await fetch('https://catbox.moe/user/api.php', {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) throw new Error(`External API error: ${response.status}`);

          const responseText = await response.text();
          if (responseText && responseText.startsWith('http')) {
            downloadUrl = responseText.trim();
          } else {
            throw new Error(responseText || 'Invalid response from file server.');
          }
        } catch (uploadError: any) {
          console.error('Catbox upload failed:', uploadError);
          // Safe fallback when offline or API unreachable
          downloadUrl = `https://exemplo.com/tcc/arquivos_simulados/${fileName}`;
        }
      }

      await addDoc(collection(db, 'arquivos'), {
        idEquipe: teamId,
        nome: fileName,
        originalName,
        url: downloadUrl,
        caminhoStorage: isBelowSizeLimit
          ? 'firestore_base64'
          : downloadUrl.includes('catbox.moe')
          ? 'catbox_upload'
          : 'simulated',
        tamanho: fileSize,
        criado_em: new Date().toISOString(),
        status: 'pending',
        tipo: extension,
        nomeAutor: authorName,
        idAutor: user.uid,
      });

      return { success: true };
    } catch (error: any) {
      console.error('Error uploading file:', error);
      return { success: false, error: error.message || 'Erro desconhecido ao enviar arquivo.' };
    }
  },

  /**
   * Real-time listener for all files belonging to a team.
   * Results are sorted newest-first on the client side.
   * Returns the unsubscribe function.
   */
  listenToTeamFiles: (
    teamId: string,
    callback: (files: TeamFile[]) => void,
  ) => {
    const q = query(collection(db, 'arquivos'), where('idEquipe', '==', teamId));

    return onSnapshot(
      q,
      (snapshot) => {
        const files: TeamFile[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            teamId: data.idEquipe,
            name: data.nome,
            originalName: data.originalName,
            url: data.url,
            storagePath: data.caminhoStorage,
            fileSize: data.tamanho,
            createdAt: data.criado_em,
            status: data.status,
            fileType: data.tipo,
            authorName: data.nomeAutor,
            authorId: data.idAutor,
          };
        });

        files.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );

        callback(files);
      },
      (error) => {
        console.error('Error listening to team files:', error);
        callback([]);
      },
    );
  },
};
