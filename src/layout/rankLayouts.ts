import { claimOnSpace, scoreCells } from '../score/score';
import type { Box, Layout, Photo } from '../types';
import { generateCandidates, type Candidate } from './candidates';
import { fitPhoto, placeCell, type Fit } from './fitCell';
import { bestForTemplate, templates } from './grid';

export type LayoutPhoto = Pick<Photo, 'id' | 'width' | 'height' | 'subjects'>;

/** Scores candidates and returns the best ones that look different from each other. */
export function rankLayouts(photos: LayoutPhoto[], canvasAspect = 1, count = 3): Layout[] {
  // Many candidates share a photo and cell shape, so each crop is worked out once.
  const fits = new Map<string, Fit>();
  const fitFor = (index: number, rect: Box, decimals: number) => {
    const aspect = (rect.w / rect.h) * canvasAspect;
    const key = `${index}:${aspect.toFixed(decimals)}`;
    let fit = fits.get(key);
    if (!fit) {
      fit = fitPhoto(photos[index], aspect);
      fits.set(key, fit);
    }
    return fit;
  };

  const build = ({ id, order, rects }: Candidate, decimals: number): Layout => {
    const shown = order.map((index) => photos[index]);
    const cells = rects.map((rect, i) => placeCell(shown[i].id, rect, fitFor(order[i], rect, decimals)));
    return { id, aspect: canvasAspect, cells, ...scoreCells(shown, cells) };
  };

  let scored: Layout[];
  if (photos.length <= 3) {
    scored = generateCandidates(photos.length as 2 | 3, canvasAspect).map((c) => build(c, 6));
  } else {
    const sized = photos.map((p) => ({ aspect: p.width / p.height, claim: claimOnSpace(p.subjects) }));
    // The search reuses crops of nearly the same shape; the winners are then redone exactly.
    scored = templates(photos.length).map((template) => {
      const { candidate } = bestForTemplate(template, sized, canvasAspect, (c) => build(c, 2).score);
      fits.clear();
      return build(candidate, 6);
    });
  }

  // Rounding first means tiny floating point differences count as ties, broken by id.
  const rounded = (score: number) => Math.round(score * 1e6);
  scored.sort((a, b) => rounded(b.score) - rounded(a.score) || (a.id < b.id ? -1 : 1));

  // Smaller cells on a busier canvas make smaller changes noticeable.
  const change = photos.length <= 3 ? 0.15 : 0.1;
  const best: Layout[] = [];
  for (const layout of scored) {
    if (best.length === count) break;
    if (best.every((chosen) => looksDifferent(chosen, layout, change))) best.push(layout);
  }
  return best;
}

/**
 * At least one photo has to get a clearly different cell shape or size. Mirrored
 * layouts and slightly moved splits look like the same collage.
 */
function looksDifferent(a: Layout, b: Layout, change: number): boolean {
  return a.cells.some((cell) => {
    const other = b.cells.find((c) => c.photoId === cell.photoId)!;
    return (
      Math.abs(cell.rect.w - other.rect.w) >= change - 1e-9 || Math.abs(cell.rect.h - other.rect.h) >= change - 1e-9
    );
  });
}
