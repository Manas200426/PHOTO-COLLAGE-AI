import { centerCrop } from '../edit/edit';
import type { Box, Layout } from '../types';
import { containRect, fitPhoto, placeCell } from './fitCell';
import type { LayoutPhoto } from './rankLayouts';

/** Sizes are shares of the canvas width. */
export type Frame = {
  /** Space between cells and around the edge. */
  gap: number;
  /** Width of the print around each photo, for Polaroid. Zero for no print. */
  side: number;
  /** A print's bottom edge, as a multiple of `side`. Polaroid's by default. */
  bottom?: number;
  /** Extra strip left on two opposite edges, as a share of the canvas's shorter side. */
  band?: number;
};

export const NO_FRAME: Frame = { gap: 0, side: 0 };

/** A print's bottom edge is this many times as wide as its other edges. */
const BOTTOM = 3.5;
/** A print's side edge is never more than this share of the cell, so small cells keep their photo. */
const MAX_SIDE_SHARE = 0.05;

/** Leaves the same gap between cells and around the edge. */
const inset = ({ x, y, w, h }: Box, gapX: number, gapY: number): Box => ({
  x: gapX + x * (1 - gapX),
  y: gapY + y * (1 - gapY),
  w: w * (1 - gapX) - gapX,
  h: h * (1 - gapY) - gapY,
});

/**
 * The same layout with gaps and prints. Cells change shape a little, so each crop is
 * chosen again to avoid stretching. The score stays that of the plain layout.
 */
export function applyFrame(layout: Layout, photos: LayoutPhoto[], frame: Frame): Layout {
  const { gap, side, bottom = BOTTOM, band = 0 } = frame;
  if (gap === 0 && side === 0) return layout;
  const { aspect } = layout;
  // The strips run along the longer side: top and bottom unless the canvas is tall.
  const bandX = aspect < 1 ? band : 0;
  const bandY = aspect < 1 ? 0 : band;
  const between = ({ x, y, w, h }: Box): Box => ({
    x: bandX + x * (1 - 2 * bandX),
    y: bandY + y * (1 - 2 * bandY),
    w: w * (1 - 2 * bandX),
    h: h * (1 - 2 * bandY),
  });

  const cells = layout.cells.map((cell) => {
    const photo = photos.find((p) => p.id === cell.photoId)!;
    // The same number of pixels in both directions.
    const outer = inset(between(cell.rect), gap, gap * aspect);
    const edge = Math.min(side, outer.w * MAX_SIDE_SHARE, (outer.h / aspect) * MAX_SIDE_SHARE);
    let rect = {
      x: outer.x + edge,
      y: outer.y + edge * aspect,
      w: outer.w - 2 * edge,
      h: outer.h - (1 + bottom) * edge * aspect,
    };
    const print = edge > 0 ? outer : undefined;
    let shape = (rect.w / rect.h) * aspect;
    let fit = fitPhoto(photo, shape);

    // A border must not bring in blur. Where the new shape would, the photo area is
    // moved back towards its old shape, only as far as needed, leaving a little more
    // border on two sides.
    if (fit.whole && !cell.image && !cell.moved) {
      let unsafe = shape;
      const plain = between(cell.rect);
      let safe = (plain.w / plain.h) * aspect;
      for (let step = 0; step < 8; step++) {
        const middle = (safe + unsafe) / 2;
        if (fitPhoto(photo, middle).whole) unsafe = middle;
        else safe = middle;
      }
      rect = containRect(rect, safe, shape);
      shape = safe;
      fit = fitPhoto(photo, shape);
    }

    if (cell.moved) {
      // Keep the spot the user chose: a window of the new shape around the same point.
      const { crop } = cell;
      const w = Math.min(1, shape / fit.photoAspect);
      const h = Math.min(1, fit.photoAspect / shape);
      return { ...cell, rect, print, crop: centerCrop(w, h, crop.x + crop.w / 2, crop.y + crop.h / 2) };
    }
    return { ...placeCell(cell.photoId, rect, fit), print };
  });
  return { ...layout, cells };
}
