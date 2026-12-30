import type { Box, Subject } from '../types';

export type PixelBox = { originX: number; originY: number; width: number; height: number };

const PET_LABELS = new Set(['cat', 'dog', 'bird', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe']);
const SAME_FACE_OVERLAP = 0.3;

/** Below these shares of the photo, a detection is something in the background. */
const PROMINENT_AREA = { face: 0.0015, person: 0.03, pet: 0.02, object: 0.05 };

export function kindOfLabel(label: string): Subject['kind'] {
  if (label === 'person') return 'person';
  return PET_LABELS.has(label) ? 'pet' : 'object';
}

/** Turns a pixel box into a 0..1 box, clipped to the photo. */
export function normalizeBox(box: PixelBox, width: number, height: number): Box {
  const clip = (v: number) => Math.min(1, Math.max(0, v));
  const x = clip(box.originX / width);
  const y = clip(box.originY / height);
  return {
    x,
    y,
    w: clip((box.originX + box.width) / width) - x,
    h: clip((box.originY + box.height) / height) - y,
  };
}

function overlap(a: Box, b: Box): number {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const shared = w * h;
  return shared === 0 ? 0 : shared / (a.w * a.h + b.w * b.h - shared);
}

/** Both face models often find the same face. Keeps the most confident box of each. */
export function mergeFaces(faces: Subject[]): Subject[] {
  const kept: Subject[] = [];
  for (const face of [...faces].sort((a, b) => b.confidence - a.confidence)) {
    if (!kept.some((k) => overlap(k.box, face.box) > SAME_FACE_OVERLAP)) kept.push(face);
  }
  return kept;
}

function containsCenter(outer: Box, inner: Box): boolean {
  const cx = inner.x + inner.w / 2;
  const cy = inner.y + inner.h / 2;
  return cx >= outer.x && cx <= outer.x + outer.w && cy >= outer.y && cy <= outer.y + outer.h;
}

/** The face models sometimes report a face on a cat or dog. Drops those unless a person is there too. */
export function dropAnimalFaces(faces: Subject[], others: Subject[]): Subject[] {
  return faces.filter((face) => {
    const onPet = others.some((o) => o.kind === 'pet' && containsCenter(o.box, face.box));
    const onPerson = others.some((o) => o.kind === 'person' && containsCenter(o.box, face.box));
    return !onPet || onPerson;
  });
}

/** Big enough to be what the photo is about. A few tiny figures in the distance are not. */
export function isProminent({ kind, box }: Subject): boolean {
  return kind !== 'focus' && kind !== 'salient' && box.w * box.h >= PROMINENT_AREA[kind];
}
