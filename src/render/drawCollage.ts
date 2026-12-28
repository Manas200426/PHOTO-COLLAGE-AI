import type { Layout } from '../types';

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
  for (const { photoId, rect, crop } of layout.cells) {
    const image = images.get(photoId)!;
    // Rounding both edges keeps neighbouring cells flush, with no seams.
    const left = Math.round(rect.x * size);
    const top = Math.round(rect.y * size);
    const width = Math.round((rect.x + rect.w) * size) - left;
    const height = Math.round((rect.y + rect.h) * size) - top;
    context.drawImage(
      image,
      crop.x * image.width,
      crop.y * image.height,
      crop.w * image.width,
      crop.h * image.height,
      left,
      top,
      width,
      height,
    );
  }
}
