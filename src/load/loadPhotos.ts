import type { Photo } from '../types';
import { fitLongSide } from './size';

export const PHOTO_COUNT = 3;
const DETECTION_LONG_SIDE = 1024;

export type LoadedPhoto = Photo & {
  name: string;
  /** Small copy for detection and on-screen preview. Export uses `bitmap`. */
  detectionBitmap: ImageBitmap;
};

export async function loadPhoto(file: File, id: string): Promise<LoadedPhoto> {
  let bitmap: ImageBitmap;
  try {
    // Applies the EXIF rotation, so phone portraits come out upright.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(decodeErrorMessage(file));
  }

  const size = fitLongSide(bitmap.width, bitmap.height, DETECTION_LONG_SIDE);
  const detectionBitmap = await createImageBitmap(bitmap, {
    resizeWidth: size.width,
    resizeHeight: size.height,
    resizeQuality: 'high',
  });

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

/** Loads exactly three photos, in the order picked. All of them load or none do. */
export async function loadPhotos(files: File[]): Promise<LoadedPhoto[]> {
  if (files.length !== PHOTO_COUNT) {
    throw new Error(`Pick exactly ${PHOTO_COUNT} photos. You picked ${files.length}.`);
  }

  const results = await Promise.allSettled(files.map((file, i) => loadPhoto(file, `photo-${i + 1}`)));
  const loaded = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const failed = results.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : []));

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
