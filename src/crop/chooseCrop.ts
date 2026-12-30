import { IMPORTANCE } from '../score/weights';
import type { Box, Subject } from '../types';

/**
 * Face boxes run from brow to chin. This is the room hair needs above, as shares of the
 * face height. A person box tells us where the head really ends, within these limits.
 */
const HAIR = { min: 0.35, usual: 0.6, max: 1 };
const FACE_SIDE_MARGIN = 0.1;
/**
 * Where no face was found on a person or pet, the head is taken to be this top share
 * of the box. Pets' heads are large for their bodies.
 */
const HEAD_SHARE = { person: 0.25, pet: 0.45 };
/** Heads much smaller than the biggest one are background and may be cut. */
const BACKGROUND_HEAD = 0.06;
/** Breathing room above the highest head, as a share of the window. */
const HEADROOM = 0.04;

export type Head = { box: Box; withHair: Box; isFace: boolean; isFocus?: boolean };

/** A stretch of a subject along the axis the window slides on. */
type Span = { start: number; end: number; weight: number };

/**
 * The largest window of the cell's shape inside the photo, slid to keep, in this order:
 * faces and heads, then the hair above them, then the most weighted subject area.
 * Returns a 0..1 box.
 *
 * @param photoAspect photo width / height
 * @param cellAspect cell width / height
 */
export function chooseCrop(photoAspect: number, cellAspect: number, subjects: Subject[]): Box {
  const w = Math.min(1, cellAspect / photoAspect);
  const h = Math.min(1, photoAspect / cellAspect);
  const horizontal = w < 1; // otherwise the window slides up and down, or not at all
  const size = horizontal ? w : h;

  const span = (box: Box, importance: number): Span => {
    const start = horizontal ? box.x : box.y;
    const length = horizontal ? box.w : box.h;
    // The other axis is never cropped, so it only scales how much the subject counts.
    const across = horizontal ? box.h : box.w;
    return { start, end: start + length, weight: importance * across };
  };

  const heads = mainHeads(subjects);
  if (!horizontal) {
    for (const head of heads) head.withHair = addAbove(head.withHair, HEADROOM * size);
  }
  const tiers = [
    heads.map((head) => span(head.box, 1)),
    heads.map((head) => span(head.withHair, 1)),
    subjects.map((subject) => span(subject.box, IMPORTANCE[subject.kind])),
  ];

  // Where we would like the window: centered on the subjects, or on the photo.
  let preferred = centroid(tiers[2]) - size / 2;
  if (!horizontal && heads.some((head) => !head.isFocus)) {
    // Sliding up and down, start high enough to clear the top head...
    preferred = Math.min(preferred, Math.min(...heads.map((head) => head.withHair.y)));
    // ...but not so high that chins are lost.
    const faces = heads.filter((head) => head.isFace).map((head) => head.box);
    if (faces.length > 0) {
      const top = Math.min(...faces.map((face) => face.y));
      const bottom = Math.max(...faces.map((face) => face.y + face.h));
      preferred = Math.max(preferred, Math.min(bottom - size, (top + bottom - size) / 2));
    }
  }

  const offset = bestOffset(size, tiers, preferred);
  return horizontal ? { x: offset, y: 0, w, h } : { x: 0, y: offset, w, h };
}

/**
 * What must not be cut: detected faces, the top of any person or pet with no detected
 * face, and all of the standout thing in a photo that has one.
 */
export function mainHeads(subjects: Subject[]): Head[] {
  const faces = subjects.filter((s) => s.kind === 'face').map((s) => s.box);
  const bodySubjects = subjects.filter((s) => s.kind === 'person' || s.kind === 'pet');
  const bodies = bodySubjects.map((s) => s.box);

  const heads: Head[] = faces.map((face) => ({ box: face, withHair: withHair(face, bodies), isFace: true }));
  for (const { kind, box: body } of bodySubjects) {
    if (faces.some((face) => containsCenter(body, face))) continue;
    const top = { x: body.x, y: body.y, w: body.w, h: body.h * HEAD_SHARE[kind as 'person' | 'pet'] };
    heads.push({ box: top, withHair: top, isFace: false });
  }

  for (const { box } of subjects.filter((s) => s.kind === 'focus')) {
    heads.push({ box, withHair: box, isFace: false, isFocus: true });
  }

  const area = (head: Head) => head.box.w * head.box.h;
  const biggest = Math.max(0, ...heads.map(area));
  return heads.filter((head) => area(head) >= biggest * BACKGROUND_HEAD);
}

function containsCenter(outer: Box, inner: Box): boolean {
  const cx = inner.x + inner.w / 2;
  const cy = inner.y + inner.h / 2;
  return cx >= outer.x && cx <= outer.x + outer.w && cy >= outer.y && cy <= outer.y + outer.h;
}

function addAbove(box: Box, extra: number): Box {
  const y = Math.max(0, box.y - extra);
  return { x: box.x, y, w: box.w, h: box.y + box.h - y };
}

/** Widens a face box to take in the hair. */
function withHair(face: Box, bodies: Box[]): Box {
  const { x, y, w, h } = face;
  // The top of the person this face belongs to, if the face sits near the top of them.
  const bodyTop = bodies
    .filter((body) => containsCenter(body, face) && body.y >= y - h * HAIR.max && body.y <= y)
    .map((body) => body.y);
  const hairTop = bodyTop.length > 0 ? Math.min(y - h * HAIR.min, ...bodyTop) : y - h * HAIR.usual;

  const left = Math.max(0, x - w * FACE_SIDE_MARGIN);
  const top = Math.max(0, hairTop);
  return { x: left, y: top, w: Math.min(1, x + w * (1 + FACE_SIDE_MARGIN)) - left, h: y + h - top };
}

/** Weighted middle of the subjects, or the middle of the photo. */
function centroid(spans: Span[]): number {
  let total = 0;
  let sum = 0;
  for (const s of spans) {
    const area = s.weight * (s.end - s.start);
    total += area;
    sum += area * ((s.start + s.end) / 2);
  }
  return total > 0 ? sum / total : 0.5;
}

/** Best window position: each tier only decides between positions the earlier ones tie on. */
function bestOffset(size: number, tiers: Span[][], preferred: number): number {
  const clamp = (offset: number) => Math.min(1 - size, Math.max(0, offset));
  const kept = (spans: Span[], offset: number) =>
    spans.reduce((sum, s) => sum + s.weight * Math.max(0, Math.min(s.end, offset + size) - Math.max(s.start, offset)), 0);

  // The kept area only changes slope where a window edge meets a subject edge,
  // so the best position is one of these or the preferred one.
  const target = clamp(preferred);
  const candidates = tiers
    .flat()
    .flatMap((s) => [s.start, s.end, s.start - size, s.end - size].map(clamp));

  const rank = (offset: number) => [...tiers.map((spans) => kept(spans, offset)), -Math.abs(offset - target)];
  let best = target;
  let bestRank = rank(target);
  for (const offset of candidates) {
    const next = rank(offset);
    const first = next.findIndex((value, i) => Math.abs(value - bestRank[i]) > 1e-9);
    if (first !== -1 && next[first] > bestRank[first]) {
      best = offset;
      bestRank = next;
    }
  }
  return best;
}
