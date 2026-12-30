import { describe, expect, it } from 'vitest';
import { scoreCells } from '../score/score';
import type { Subject } from '../types';
import { containRect, fitPhoto, placeCell } from './fitCell';

const subject = (kind: Subject['kind'], x: number, y: number, w: number, h: number): Subject => ({
  kind,
  box: { x, y, w, h },
  confidence: 0.9,
});
const photo = (subjects: Subject[]) => ({ id: 'a', width: 4000, height: 3000, subjects });
const cellRect = { x: 0, y: 0, w: 0.25, h: 1 };

describe('fitPhoto', () => {
  it('crops when the face stays whole', () => {
    expect(fitPhoto(photo([subject('face', 0.1, 0.3, 0.1, 0.2)]), 1 / 2).whole).toBe(false);
  });

  it('shows the whole photo when two faces cannot both fit', () => {
    const faces = [subject('face', 0.05, 0.3, 0.15, 0.2), subject('face', 0.8, 0.3, 0.15, 0.2)];
    const fit = fitPhoto(photo(faces), 1 / 2);
    expect(fit.whole).toBe(true);
    expect(fit.crop).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it('shows the whole photo when a pet would be cut', () => {
    expect(fitPhoto(photo([subject('pet', 0.05, 0.2, 0.9, 0.7)]), 1 / 3).whole).toBe(true);
  });

  it('still crops when only legs or arms would be trimmed', () => {
    const person = subject('person', 0.05, 0.1, 0.9, 0.9);
    const face = subject('face', 0.45, 0.15, 0.1, 0.12);
    expect(fitPhoto(photo([person, face]), 1 / 2).whole).toBe(false);
  });
});

describe('a photo with one standout thing', () => {
  const sign = [subject('focus', 0.28, 0.4, 0.46, 0.32)];

  it('is cropped around it when it fits', () => {
    const fit = fitPhoto(photo(sign), 1);
    expect(fit.whole).toBe(false);
    expect(fit.crop.x).toBeLessThanOrEqual(0.28);
    expect(fit.crop.x + fit.crop.w).toBeGreaterThanOrEqual(0.74);
  });

  it('is shown whole when the cell would cut it', () => {
    expect(fitPhoto(photo(sign), 8).whole).toBe(true);
  });
});

describe('containRect', () => {
  it('centers the whole photo inside the cell without stretching it', () => {
    const image = containRect(cellRect, 4 / 3, 1 / 4);
    expect(image.w).toBeCloseTo(0.25);
    expect((image.w / image.h)).toBeCloseTo(4 / 3);
    expect(image.y + image.h / 2).toBeCloseTo(0.5);
  });
});

describe('score of a blurred cell', () => {
  it('charges for the blur instead of the cut', () => {
    const subjects = [subject('pet', 0.05, 0.2, 0.9, 0.7)];
    const cell = placeCell('a', cellRect, fitPhoto(photo(subjects), 1 / 4));
    const { breakdown } = scoreCells([photo(subjects)], [cell]);
    expect(breakdown.faceCut).toBe(0);
    expect(breakdown.subjectCut).toBe(0);
    expect(breakdown.cropLoss).toBe(0);
    expect(breakdown.blurFill).toBeGreaterThan(20);
  });
});
