import type { Photo } from '../types';
import { fitLongSide } from './size';

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 9;
/**
 * With many photos each cell is small, so very large originals are reduced to save
 * memory, which phones run short of.
 */
const MANY_PHOTOS = 4;
const MANY_LONG_SIDE = 3072;
const DETECTION_LONG_SIDE = 1024;

export type LoadedPhoto = Photo & {
  name: string;
  /** Small copy for detection and on-screen preview. Export uses `bitmap`. */
  detectionBitmap: ImageBitmap;
};

const resize = (bitmap: ImageBitmap, maxSide: number) => {
  const size = fitLongSide(bitmap.width, bitmap.height, maxSide);
  return createImageBitmap(bitmap, { resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'high' });
};

export async function loadPhoto(file: File, id: string, maxSide = Infinity): Promise<LoadedPhoto> {
  let bitmap: ImageBitmap;
  try {
    // Applies the EXIF rotation, so phone portraits come out upright.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(decodeErrorMessage(file));
  }

  if (Math.max(bitmap.width, bitmap.height) > maxSide) {
    const smaller = await resize(bitmap, maxSide);
    bitmap.close();
    bitmap = smaller;
  }
  const detectionBitmap = await resize(bitmap, DETECTION_LONG_SIDE);

  return {
    id,
    name: file.name,
    width: bitmap.width,
    height: bitmap.height,
    bitmap,
    detectionBitmap,
    subjects: [],
  };
}

/** Loads 2 to 9 photos, in the order picked. All of them load or none do. */
export async function loadPhotos(files: File[]): Promise<LoadedPhoto[]> {
  if (files.length < MIN_PHOTOS || files.length > MAX_PHOTOS) {
    throw new Error(`Pick ${MIN_PHOTOS} to ${MAX_PHOTOS} photos. You picked ${files.length}.`);
  }

  const maxSide = files.length > MANY_PHOTOS ? MANY_LONG_SIDE : Infinity;
  const loaded: LoadedPhoto[] = [];
  const failed: string[] = [];
  // One at a time, so that only one full-size decode is in memory at once.
  for (const [i, file] of files.entries()) {
    try {
      loaded.push(await loadPhoto(file, `photo-${i + 1}`, maxSide));
    } catch (error) {
      failed.push((error as Error).message);
    }
  }

  if (failed.length > 0) {
    loaded.forEach(releasePhoto);
    throw new Error(failed.join(' '));
  }
  return loaded;
}

export function releasePhoto(photo: LoadedPhoto): void {
  photo.bitmap.close();
  photo.detectionBitmap.close();
}

function decodeErrorMessage(file: File): string {
  const isHeic = /\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type);
  return isHeic
    ? `Could not open ${file.name}. This browser cannot read HEIC photos. Export it as JPEG and try again.`
    : `Could not open ${file.name}. Try a JPEG, PNG or WebP photo.`;
}
