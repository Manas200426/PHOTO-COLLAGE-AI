import { fitPhoto, placeCell } from '../layout/fitCell';
import type { LayoutPhoto } from '../layout/rankLayouts';
import type { Box, Cell, Layout } from '../types';

/** Exchanges the photos in two cells and crops each for its new cell. */
export function swapPhotos(layout: Layout, a: number, b: number, photos: LayoutPhoto[]): Layout {
  if (a === b) return layout;
  const put = (photoId: string, rect: Box) => {
    const photo = photos.find((p) => p.id === photoId)!;
    return placeCell(photoId, rect, fitPhoto(photo, (rect.w / rect.h) * layout.aspect));
  };
  const cells = [...layout.cells];
  cells[a] = put(layout.cells[b].photoId, layout.cells[a].rect);
  cells[b] = put(layout.cells[a].photoId, layout.cells[b].rect);
  return { ...layout, cells, edited: true };
}

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

/** Moves a crop to be centered on a point, staying inside the photo. */
export function centerCrop(w: number, h: number, centerX: number, centerY: number): Box {
  return { x: clamp(centerX - w / 2, 1 - w), y: clamp(centerY - h / 2, 1 - h), w, h };
}

/**
 * Drags the photo inside its cell. `dx` and `dy` are how far the finger moved, as
 * shares of the canvas. A whole photo on a blurred background has nowhere to move.
 */
export function panPhoto(layout: Layout, index: number, dx: number, dy: number): Layout {
  const { rect, crop, image } = layout.cells[index];
  if (image) return layout;

  // Dragging the picture right shows more of what is on its left.
  const moved: Cell = {
    ...layout.cells[index],
    crop: { ...crop, x: clamp(crop.x - (dx / rect.w) * crop.w, 1 - crop.w), y: clamp(crop.y - (dy / rect.h) * crop.h, 1 - crop.h) },
    moved: true,
  };
  return { ...layout, cells: layout.cells.map((cell, i) => (i === index ? moved : cell)), edited: true };
}

/** The cell under a point given as shares of the canvas, or -1. */
export function cellAt(layout: Layout, x: number, y: number): number {
  return layout.cells.findIndex(({ rect }) => x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h);
}
