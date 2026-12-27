import { IMPORTANCE } from '../score/weights';
import type { Box, Subject } from '../types';

/**
 * Face boxes run from brow to chin, so a crop that only just holds one looks cut off.
 * Extra room around a face, as shares of the face box.
 */
const FACE_MARGIN = { top: 0.35, side: 0.1, bottom: 0.1 };

/** A subject along the axis the window slides on. */
type Span = { start: number; end: number; weight: number };

/**
 * The largest window of the cell's shape inside the photo, slid to keep
 * the most weighted subject area. Returns a 0..1 box.
 *
 * @param photoAspect photo width / height
 * @param cellAspect cell width / height
 */
export function chooseCrop(photoAspect: number, cellAspect: number, subjects: Subject[]): Box {
  const w = Math.min(1, cellAspect / photoAspect);
  const h = Math.min(1, photoAspect / cellAspect);
  const horizontal = w < 1; // otherwise the window slides up and down, or not at all
  const size = horizontal ? w : h;

  const spans: Span[] = subjects.map((subject) => {
    const box = subject.kind === 'face' ? withMargin(subject.box) : subject.box;
    const start = horizontal ? box.x : box.y;
    const length = horizontal ? box.w : box.h;
    // The other axis is never cropped, so it only scales how much the subject counts.
    const across = horizontal ? box.h : box.w;
    return { start, end: start + length, weight: IMPORTANCE[subject.kind] * across };
  });

  const offset = bestOffset(size, spans);
  return horizontal ? { x: offset, y: 0, w, h } : { x: 0, y: offset, w, h };
}

function bestOffset(size: number, spans: Span[]): number {
  const clamp = (offset: number) => Math.min(1 - size, Math.max(0, offset));
  const kept = (offset: number) =>
    spans.reduce((sum, s) => sum + s.weight * Math.max(0, Math.min(s.end, offset + size) - Math.max(s.start, offset)), 0);

  // Where we would like the window: centered on the subjects, or on the photo.
  const total = spans.reduce((sum, s) => sum + s.weight * (s.end - s.start), 0);
  const centroid =
    total > 0 ? spans.reduce((sum, s) => sum + s.weight * (s.end - s.start) * ((s.start + s.end) / 2), 0) / total : 0.5;
  const preferred = clamp(centroid - size / 2);

  // The kept area only changes slope where a window edge meets a subject edge,
  // so the best position is one of these or the preferred one.
  const candidates = spans.flatMap((s) => [s.start, s.end, s.start - size, s.end - size].map(clamp));

  let best = preferred;
  let bestKept = kept(preferred);
  for (const offset of candidates) {
    const value = kept(offset);
    const better = value > bestKept + 1e-9;
    const tieButCloser = value > bestKept - 1e-9 && Math.abs(offset - preferred) < Math.abs(best - preferred);
    if (better || tieButCloser) {
      best = offset;
      bestKept = Math.max(value, bestKept);
    }
  }
  return best;
}

function withMargin({ x, y, w, h }: Box): Box {
  const left = Math.max(0, x - w * FACE_MARGIN.side);
  const top = Math.max(0, y - h * FACE_MARGIN.top);
  const right = Math.min(1, x + w * (1 + FACE_MARGIN.side));
  const bottom = Math.min(1, y + h * (1 + FACE_MARGIN.bottom));
  return { x: left, y: top, w: right - left, h: bottom - top };
}
