import type { Layout } from '../types';
import { drawCollage } from './drawCollage';

export const EXPORT_SIZE = 2048;

/** Renders a layout from the original photos as a PNG. */
export function exportCollage(layout: Layout, originals: Map<string, ImageBitmap>): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = EXPORT_SIZE;
  drawCollage(canvas.getContext('2d')!, layout, originals, EXPORT_SIZE);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the PNG.'))), 'image/png');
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
