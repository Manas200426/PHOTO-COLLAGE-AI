import { chooseCrop, mainHeads } from '../crop/chooseCrop';
import { cutShare } from '../score/score';
import { MAX_CUT } from '../score/weights';
import type { Box, Cell, Subject } from '../types';
import type { LayoutPhoto } from './rankLayouts';

/** How one photo goes into a cell of a given shape. */
export type Fit = { crop: Box; whole: boolean; photoAspect: number; cellAspect: number };

function cutsSomethingImportant(subjects: Subject[], crop: Box): boolean {
  const headCut = mainHeads(subjects).some((head) =>
    head.isFace
      ? cutShare(head.box, crop) > MAX_CUT.face || cutShare(head.withHair, crop) > MAX_CUT.hair
      : cutShare(head.box, crop) > (head.isFocus ? MAX_CUT.focus : MAX_CUT.head),
  );
  return headCut || subjects.some((s) => s.kind === 'pet' && cutShare(s.box, crop) > MAX_CUT.pet);
}

/** Crops the photo to the cell, or keeps all of it if cropping would cut too much. */
export function fitPhoto({ width, height, subjects }: LayoutPhoto, cellAspect: number): Fit {
  const photoAspect = width / height;
  const crop = chooseCrop(photoAspect, cellAspect, subjects);
  const whole = cutsSomethingImportant(subjects, crop);
  return { crop: whole ? { x: 0, y: 0, w: 1, h: 1 } : crop, whole, photoAspect, cellAspect };
}

/** The largest box of the photo's shape, centered in the cell. */
export function containRect(rect: Box, photoAspect: number, cellAspect: number): Box {
  const w = rect.w * Math.min(1, photoAspect / cellAspect);
  const h = rect.h * Math.min(1, cellAspect / photoAspect);
  return { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h };
}

export function placeCell(photoId: string, rect: Box, fit: Fit): Cell {
  const cell = { photoId, rect, crop: fit.crop };
  return fit.whole ? { ...cell, image: containRect(rect, fit.photoAspect, fit.cellAspect) } : cell;
}
