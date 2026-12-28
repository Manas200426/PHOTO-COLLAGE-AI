import { chooseCrop } from '../crop/chooseCrop';
import type { Box, Layout } from '../types';
import type { LayoutPhoto } from './rankLayouts';

/** Gap width as a share of the canvas. */
export const SPACING = { none: 0, thin: 0.01, wide: 0.025 };

export type Spacing = keyof typeof SPACING;

/** Leaves the same gap between cells and around the edge. */
const inset = ({ x, y, w, h }: Box, gap: number): Box => ({
  x: gap + x * (1 - gap),
  y: gap + y * (1 - gap),
  w: w * (1 - gap) - gap,
  h: h * (1 - gap) - gap,
});

/**
 * The same layout with gaps. Cells change shape a little, so each crop is chosen
 * again to avoid stretching. The score stays that of the layout without gaps.
 */
export function applySpacing(layout: Layout, photos: LayoutPhoto[], gap: number): Layout {
  if (gap === 0) return layout;

  const cells = layout.cells.map((cell) => {
    const { width, height, subjects } = photos.find((p) => p.id === cell.photoId)!;
    const rect = inset(cell.rect, gap);
    return { ...cell, rect, crop: chooseCrop(width / height, rect.w / rect.h, subjects) };
  });
  return { ...layout, cells };
}
