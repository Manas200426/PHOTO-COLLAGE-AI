import type { Box, Layout } from '../types';
import { drawBlurred } from './blur';

/** How everything around the photos looks. */
export type Paint = {
  /** A color, or two colors for a diagonal gradient. */
  background: string | [string, string];
  /** Corner radius of each cell, as a share of the canvas width. */
  radius: number;
};

const PLAIN: Paint = { background: '#fff', radius: 0 };

/** Draws a layout onto a canvas of the given pixel size, which should have the layout's shape. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  layout: Layout,
  images: Map<string, ImageBitmap>,
  width: number,
  height: number,
  { background, radius }: Paint = PLAIN,
): void {
  context.imageSmoothingQuality = 'high';
  // Shows through wherever the layout leaves gaps.
  if (typeof background === 'string') context.fillStyle = background;
  else {
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, background[0]);
    gradient.addColorStop(1, background[1]);
    context.fillStyle = gradient;
  }
  context.fillRect(0, 0, width, height);

  for (const { photoId, rect, crop, image: inner, print } of layout.cells) {
    const image = images.get(photoId)!;
    const source = [crop.x * image.width, crop.y * image.height, crop.w * image.width, crop.h * image.height] as const;

    if (print) {
      context.save();
      context.shadowColor = 'rgba(0, 0, 0, 0.3)';
      context.shadowBlur = width * 0.012;
      context.shadowOffsetY = width * 0.004;
      context.fillStyle = '#fdfdfb';
      context.fillRect(...pixels(print, width, height));
      context.restore();
    }
    if (radius > 0) {
      context.save();
      context.beginPath();
      context.roundRect(...pixels(rect, width, height), radius * width);
      context.clip();
    }
    if (inner) drawBlurred(context, image, pixels(rect, width, height));
    context.drawImage(image, ...source, ...pixels(inner ?? rect, width, height));
    if (radius > 0) context.restore();
  }
}

/** Left, top, width and height in pixels. */
export function pixels({ x, y, w, h }: Box, width: number, height: number): [number, number, number, number] {
  // Rounding both edges keeps neighbouring cells flush, with no seams.
  const left = Math.round(x * width);
  const top = Math.round(y * height);
  return [left, top, Math.round((x + w) * width) - left, Math.round((y + h) * height) - top];
}
