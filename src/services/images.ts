import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AppError } from '@/errors';

/** Taille des images carrées stockées (avatars, groupes) : nette sur Retina, ~50-150 Ko. */
export const SQUARE_IMAGE_SIZE = 512;

export interface PreparedImage {
  bytes: ArrayBuffer;
  contentType: 'image/jpeg';
}

/** Chemin de stockage : dossier du propriétaire + nom aléatoire (URL non devinable). */
export function buildImagePath(folder: string, fileId: string): string {
  return `${folder}/${fileId}.jpg`;
}

/**
 * Ouvre la galerie (recadrage carré). Renvoie null si l'utilisateur annule.
 * Aucune permission n'est nécessaire : le sélecteur système est utilisé.
 */
export async function pickSquareImage(): Promise<string | null> {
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
export async function prepareSquareImage(uri: string): Promise<PreparedImage> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: SQUARE_IMAGE_SIZE, height: SQUARE_IMAGE_SIZE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const bytes = await new File(saved.uri).arrayBuffer();
  return { bytes, contentType: 'image/jpeg' };
}

/** Largeur maximale des photos partagées (chat) : bonne qualité, ~150-400 Ko. */
export const PHOTO_MAX_WIDTH = 1280;

/** Ouvre la galerie sans recadrage (photos de conversation). */
export async function pickPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled) {
    return null;
  }
  return result.assets[0]?.uri ?? null;
}

/** Redimensionne (proportions conservées) et réencode en JPEG sans métadonnées. */
export async function preparePhoto(uri: string): Promise<PreparedImage> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: PHOTO_MAX_WIDTH });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  const bytes = await new File(saved.uri).arrayBuffer();
  return { bytes, contentType: 'image/jpeg' };
}
