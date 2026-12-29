import type { Layout } from '../types';
import { drawCollage } from './drawCollage';

export const EXPORT_SIZE = 2048;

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
): Promise<Blob> {
  const { type, label, quality } = FORMATS[format];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = EXPORT_SIZE;
  drawCollage(canvas.getContext('2d')!, layout, originals, EXPORT_SIZE);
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
