import type { Box, Layout } from '../types';
import { drawBlurred } from './blur';

/** How everything around the photos looks. */
export type Paint = {
  /** A color, or two colors for a diagonal gradient. */
  background: string | [string, string];
  /** Corner radius of each cell, as a share of the canvas width. */
  radius: number;
  /** Sprocket strips of this size, as a share of the canvas's shorter side. */
  film?: number;
  /** Paper grain, tilted prints and tape. */
  scrapbook?: boolean;
};

const PLAIN: Paint = { background: '#fff', radius: 0 };

/** Draws a layout onto a canvas of the given pixel size, which should have the layout's shape. */
export function drawCollage(
  context: CanvasRenderingContext2D,
  layout: Layout,
  images: Map<string, ImageBitmap>,
  width: number,
  height: number,
  { background, radius, film, scrapbook }: Paint = PLAIN,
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
  if (film) drawSprockets(context, width, height, film);
  if (scrapbook) drawPaper(context, width, height);

  for (const [index, { photoId, rect, crop, image: inner, print }] of layout.cells.entries()) {
    const image = images.get(photoId)!;
    const source = [crop.x * image.width, crop.y * image.height, crop.w * image.width, crop.h * image.height] as const;

    const tilted = scrapbook ? print : undefined;
    if (tilted) {
      context.save();
      tilt(context, pixels(tilted, width, height), TILTS[index % TILTS.length]);
    }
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
    if (tilted) {
      drawTape(context, pixels(tilted, width, height));
      context.restore();
    }
  }
}

/** Left, top, width and height in pixels. */
export function pixels({ x, y, w, h }: Box, width: number, height: number): [number, number, number, number] {
  // Rounding both edges keeps neighbouring cells flush, with no seams.
  const left = Math.round(x * width);
  const top = Math.round(y * height);
  return [left, top, Math.round((x + w) * width) - left, Math.round((y + h) * height) - top];
}

/** Degrees each scrapbook print is turned, by its place in the layout. */
const TILTS = [-1.2, 1, 0.8, -0.9, 1.3, -0.7];

function tilt(context: CanvasRenderingContext2D, [x, y, w, h]: [number, number, number, number], degrees: number) {
  context.translate(x + w / 2, y + h / 2);
  context.rotate((degrees * Math.PI) / 180);
  context.translate(-(x + w / 2), -(y + h / 2));
}

/** A strip of clear tape across each top corner of a print. */
function drawTape(context: CanvasRenderingContext2D, [x, y, w, h]: [number, number, number, number]) {
  const length = Math.min(w, h) * 0.2;
  const thick = length * 0.32;
  for (const [cornerX, angle] of [[x, -45], [x + w, 45]]) {
    context.save();
    context.translate(cornerX, y);
    context.rotate((angle * Math.PI) / 180);
    context.fillStyle = 'rgba(236, 224, 184, 0.78)';
    context.fillRect(-length / 2, -thick / 2, length, thick);
    context.restore();
  }
}

/** The same numbers every time, so a collage always looks the same. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

/** Specks and fibres, sized by the canvas so the download matches the preview. */
function drawPaper(context: CanvasRenderingContext2D, width: number, height: number) {
  const unit = Math.min(width, height) / 900;
  const next = sequence(7);
  for (let i = 0; i < 7000; i++) {
    context.fillStyle = next() < 0.5 ? 'rgba(60, 40, 15, 0.14)' : 'rgba(255, 255, 255, 0.22)';
    const size = (1 + next() * 2) * unit;
    context.fillRect(next() * width, next() * height, size, size);
  }
  context.lineWidth = unit;
  context.strokeStyle = 'rgba(90, 60, 25, 0.16)';
  context.beginPath();
  for (let i = 0; i < 500; i++) {
    const x = next() * width;
    const y = next() * height;
    context.moveTo(x, y);
    context.lineTo(x + (next() - 0.5) * 24 * unit, y + (next() - 0.5) * 24 * unit);
  }
  context.stroke();
}

/** Holes along the top and bottom, or along the sides of a tall canvas. */
function drawSprockets(context: CanvasRenderingContext2D, width: number, height: number, film: number) {
  const tall = width < height;
  const band = film * Math.min(width, height);
  const long = tall ? height : width;
  const count = Math.round(long / (band * 0.9));
  const pitch = long / count;
  const [along, across] = [band * 0.45, band * 0.55];
  context.fillStyle = '#e9e6dd';
  context.beginPath();
  for (let i = 0; i < count; i++) {
    const at = i * pitch + (pitch - along) / 2;
    for (const edge of [(band - across) / 2, (tall ? width : height) - (band + across) / 2]) {
      if (tall) context.roundRect(edge, at, across, along, band * 0.1);
      else context.roundRect(at, edge, along, across, band * 0.1);
    }
  }
  context.fill();
}
