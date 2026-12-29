import { centerCrop } from '../edit/edit';
import type { Box, Layout } from '../types';
import { fitPhoto, placeCell } from './fitCell';
import type { LayoutPhoto } from './rankLayouts';

/** Gap width as a share of the canvas. */
export const SPACING = { none: 0, thin: 0.01, wide: 0.025 };

export type Spacing = keyof typeof SPACING;

/** Leaves the same gap between cells and around the edge. */
const inset = ({ x, y, w, h }: Box, gapX: number, gapY: number): Box => ({
  x: gapX + x * (1 - gapX),
  y: gapY + y * (1 - gapY),
  w: w * (1 - gapX) - gapX,
  h: h * (1 - gapY) - gapY,
});

/**
 * The same layout with gaps. Cells change shape a little, so each crop is chosen
 * again to avoid stretching. The score stays that of the layout without gaps.
 */
export function applySpacing(layout: Layout, photos: LayoutPhoto[], gap: number): Layout {
  if (gap === 0) return layout;

  const cells = layout.cells.map((cell) => {
    const photo = photos.find((p) => p.id === cell.photoId)!;
    // The same number of pixels in both directions.
    const rect = inset(cell.rect, gap, gap * layout.aspect);
    const aspect = (rect.w / rect.h) * layout.aspect;
    const fit = fitPhoto(photo, aspect);

    if (cell.moved) {
      // Keep the spot the user chose: a window of the new shape around the same point.
      const { crop } = cell;
      const w = Math.min(1, aspect / fit.photoAspect);
      const h = Math.min(1, fit.photoAspect / aspect);
      return { ...cell, rect, crop: centerCrop(w, h, crop.x + crop.w / 2, crop.y + crop.h / 2) };
    }
    return placeCell(cell.photoId, rect, fit);
  });
  return { ...layout, cells };
}
