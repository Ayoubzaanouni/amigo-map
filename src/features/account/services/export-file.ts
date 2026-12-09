import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { AppError } from '@/errors';

/** Nom du fichier d'export : amigo-export-AAAA-MM-JJ.json */
export function exportFileName(date: Date): string {
  return `amigo-export-${date.toISOString().slice(0, 10)}.json`;
}

/**
 * Enregistre l'export dans le cache de l'app puis ouvre la feuille de partage
 * système (enregistrer dans Fichiers, envoyer par e-mail…). Le fichier est
 * supprimé du cache après le partage.
 */
export async function shareExportFile(data: unknown, now = new Date()): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new AppError('unknown', {
      userMessage: 'Le partage de fichiers n’est pas disponible sur cet appareil.',
    });
  }
  const file = new File(Paths.cache, exportFileName(now));
  file.create({ overwrite: true });
  await file.write(JSON.stringify(data, null, 2));
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Exporter mes données',
    });
  } finally {
    file.delete();
  }
}
