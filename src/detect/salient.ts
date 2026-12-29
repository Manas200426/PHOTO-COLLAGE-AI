import smartcrop from 'smartcrop';
import type { Subject } from '../types';
import { normalizeBox } from './convert';

/** Side of the area we look for, as a share of the photo's short side. */
const AREA_SIZE = 0.5;

/** Fallback for photos where the models find nothing: the busiest square area. */
export async function findSalientArea(bitmap: ImageBitmap): Promise<Subject> {
  // OffscreenCanvas, because this runs in a worker where there is no document.
  const canvasFactory = (width: number, height: number) => new OffscreenCanvas(width, height);
  const canvas = canvasFactory(bitmap.width, bitmap.height);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);

  const options = { width: 1, height: 1, minScale: AREA_SIZE, maxScale: AREA_SIZE, ruleOfThirds: false, canvasFactory };
  const { topCrop } = await smartcrop.crop(canvas as unknown as CanvasImageSource, options);
  const box = { originX: topCrop.x, originY: topCrop.y, width: topCrop.width, height: topCrop.height };

  // smartcrop gives no confidence value.
  return { kind: 'salient', box: normalizeBox(box, bitmap.width, bitmap.height), confidence: 1 };
}
