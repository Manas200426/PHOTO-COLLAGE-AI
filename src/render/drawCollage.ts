import type { Box, Layout } from '../types';
import { drawBlurred } from './blur';

/** Draws a layout onto a square canvas of `size` pixels. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  layout: Layout,
  images: Map<string, ImageBitmap>,
  size: number,
): void {
  context.imageSmoothingQuality = 'high';
  // Shows through wherever the layout leaves gaps.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, size, size);
  for (const { photoId, rect, crop, image: inner } of layout.cells) {
    const image = images.get(photoId)!;
    const source = [crop.x * image.width, crop.y * image.height, crop.w * image.width, crop.h * image.height] as const;
    if (inner) drawBlurred(context, image, pixels(rect, size));
    context.drawImage(image, ...source, ...pixels(inner ?? rect, size));
  }
}

/** Left, top, width and height in pixels. */
function pixels({ x, y, w, h }: Box, size: number): [number, number, number, number] {
  // Rounding both edges keeps neighbouring cells flush, with no seams.
  const left = Math.round(x * size);
  const top = Math.round(y * size);
  return [left, top, Math.round((x + w) * size) - left, Math.round((y + h) * size) - top];
}
