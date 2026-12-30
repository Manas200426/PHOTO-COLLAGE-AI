import type { Layout } from '../types';
import { drawCollage, type Paint } from './drawCollage';

/** Pixel size of the file: 2048 square, 2048 x 2560 for 4:5, 1440 x 2560 for 9:16. */
export function exportSize(aspect: number) {
  const height = aspect >= 1 ? 2048 : 2560;
  return { width: Math.round(height * aspect), height };
}

export const FORMATS = {
  png: { label: 'PNG', type: 'image/png', extension: 'png', quality: undefined },
  jpeg: { label: 'JPEG', type: 'image/jpeg', extension: 'jpg', quality: 0.92 },
};

export type ImageFormat = keyof typeof FORMATS;

/** Renders a layout from the original photos. */
export function exportCollage(
  layout: Layout,
  originals: Map<string, ImageBitmap>,
  format: ImageFormat,
  paint: Paint,
): Promise<Blob> {
  const { type, label, quality } = FORMATS[format];
  const canvas = document.createElement('canvas');
  const { width, height } = exportSize(layout.aspect);
  canvas.width = width;
  canvas.height = height;
  drawCollage(canvas.getContext('2d')!, layout, originals, width, height, paint);
  return new Promise((resolve, reject) => {
    const done = (blob: Blob | null) => (blob ? resolve(blob) : reject(new Error(`Could not create the ${label}.`)));
    canvas.toBlob(done, type, quality);
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  // Some browsers start the download after click() returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
