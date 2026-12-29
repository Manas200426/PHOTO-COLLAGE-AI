import type { Box, Layout } from '../types';
import { drawBlurred } from './blur';

/** Draws a layout onto a canvas of the given pixel size, which should have the layout's shape. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  layout: Layout,
  images: Map<string, ImageBitmap>,
  width: number,
  height: number,
): void {
  context.imageSmoothingQuality = 'high';
  // Shows through wherever the layout leaves gaps.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  for (const { photoId, rect, crop, image: inner } of layout.cells) {
    const image = images.get(photoId)!;
    const source = [crop.x * image.width, crop.y * image.height, crop.w * image.width, crop.h * image.height] as const;
    if (inner) drawBlurred(context, image, pixels(rect, width, height));
    context.drawImage(image, ...source, ...pixels(inner ?? rect, width, height));
  }
}

/** Left, top, width and height in pixels. */
export function pixels({ x, y, w, h }: Box, width: number, height: number): [number, number, number, number] {
  // Rounding both edges keeps neighbouring cells flush, with no seams.
  const left = Math.round(x * width);
  const top = Math.round(y * height);
  return [left, top, Math.round((x + w) * width) - left, Math.round((y + h) * height) - top];
}
