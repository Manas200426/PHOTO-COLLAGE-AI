import type { Subject } from '../types';
import { findSalientArea } from './salient';
import { findStandout } from './standout';

/** Long side of the copy that is searched. Small enough that lettering and noise blur away. */
const SEARCH_SIDE = 96;

/**
 * For a photo with no clear person, pet or large object: the thing that stands out,
 * or, for scenery with no single subject, just the busiest area.
 */
export async function findMainThing(bitmap: ImageBitmap): Promise<Subject> {
  const scale = SEARCH_SIDE / Math.max(bitmap.width, bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);

  const box = findStandout(context.getImageData(0, 0, width, height).data, width, height);
  return box ? { kind: 'focus', box, confidence: 1 } : findSalientArea(bitmap);
}
