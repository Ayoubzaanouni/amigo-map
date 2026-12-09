import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AppError } from '@/errors';

/** Taille de l'avatar stocké : suffisante pour les écrans Retina, ~50-150 Ko. */
export const AVATAR_SIZE = 512;

export interface PreparedImage {
  bytes: ArrayBuffer;
  contentType: 'image/jpeg';
}

/** Chemin de stockage : dossier de l'utilisateur + nom aléatoire (URL non devinable). */
export function buildAvatarPath(userId: string, fileId: string): string {
  return `${userId}/${fileId}.jpg`;
}

/**
 * Ouvre la galerie (recadrage carré). Renvoie null si l'utilisateur annule.
 * Aucune permission n'est nécessaire : le sélecteur système est utilisé.
 */
export async function pickAvatarImage(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled) {
    return null;
  }
  const uri = result.assets[0]?.uri;
  if (!uri) {
    throw new AppError('unknown', { userMessage: 'Image introuvable.' });
  }
  return uri;
}

/** Redimensionne, compresse en JPEG (supprime au passage les métadonnées EXIF/GPS). */
export async function prepareAvatarImage(uri: string): Promise<PreparedImage> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: AVATAR_SIZE, height: AVATAR_SIZE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const bytes = await new File(saved.uri).arrayBuffer();
  return { bytes, contentType: 'image/jpeg' };
}
