import { describe, expect, it } from 'vitest';
import type { Box, Subject } from '../types';
import { chooseCrop } from './chooseCrop';

const subject = (kind: Subject['kind'], x: number, y: number, w: number, h: number): Subject => ({
  kind,
  box: { x, y, w, h },
  confidence: 0.9,
});

const holds = (crop: Box, box: Box) =>
  crop.x <= box.x + 1e-9 &&
  crop.y <= box.y + 1e-9 &&
  crop.x + crop.w >= box.x + box.w - 1e-9 &&
  crop.y + crop.h >= box.y + box.h - 1e-9;

const LANDSCAPE = 4 / 3;
const PORTRAIT = 3 / 4;

describe('chooseCrop', () => {
  it('takes the largest window of the cell shape', () => {
    expect(chooseCrop(LANDSCAPE, 1, [])).toEqual({ x: 0.125, y: 0, w: 0.75, h: 1 });
    expect(chooseCrop(PORTRAIT, 1, [])).toEqual({ x: 0, y: 0.125, w: 1, h: 0.75 });
    expect(chooseCrop(LANDSCAPE, LANDSCAPE, [])).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it.each([1 / 2, 1 / 3])('keeps a person on the far left whole in a %f cell', (cellAspect) => {
    const person = subject('person', 0.02, 0.2, 0.2, 0.75);
    expect(holds(chooseCrop(LANDSCAPE, cellAspect, [person]), person.box)).toBe(true);
  });

  it('keeps a person on the far right whole', () => {
    const person = subject('person', 0.78, 0.2, 0.2, 0.75);
    expect(holds(chooseCrop(LANDSCAPE, 1 / 2, [person]), person.box)).toBe(true);
  });

  it('centers on a subject that fits with room to spare', () => {
    const crop = chooseCrop(LANDSCAPE, 1 / 2, [subject('person', 0.5, 0.2, 0.1, 0.6)]);
    expect(crop.x + crop.w / 2).toBeCloseTo(0.55);
  });

  it('prefers a face over an object of the same size', () => {
    const face = subject('face', 0.05, 0.3, 0.15, 0.2);
    const object = subject('object', 0.8, 0.3, 0.15, 0.2);
    const crop = chooseCrop(LANDSCAPE, 1 / 2, [object, face]);
    expect(holds(crop, face.box)).toBe(true);
    expect(holds(crop, object.box)).toBe(false);
  });

  it('leaves headroom above a face in a wide cell', () => {
    const person = subject('person', 0.05, 0.1, 0.9, 0.9);
    const face = subject('face', 0.35, 0.2, 0.3, 0.2);
    const crop = chooseCrop(PORTRAIT, 2, [person, face]);
    expect(crop.y).toBeLessThanOrEqual(0.2 - 0.2 * 0.35 + 1e-9);
    expect(holds(crop, face.box)).toBe(true);
  });

  it('stays inside the photo when a subject is too big to fit', () => {
    const crop = chooseCrop(LANDSCAPE, 1 / 3, [subject('person', 0, 0, 1, 1)]);
    expect(crop.x).toBeCloseTo((1 - crop.w) / 2);
    expect(crop.x + crop.w).toBeLessThanOrEqual(1);
  });

  it('keeps hair that reaches higher than usual, using the person box', () => {
    const person = subject('person', 0.3, 0.2, 0.3, 0.75);
    const face = subject('face', 0.4, 0.32, 0.1, 0.13);
    const crop = chooseCrop(LANDSCAPE, 3, [person, face]);
    expect(crop.y).toBeLessThan(0.2);
    expect(holds(crop, face.box)).toBe(true);
  });

  it('keeps every head in a group when bodies pull the window down', () => {
    const near = [subject('face', 0.15, 0.22, 0.22, 0.25), subject('person', 0, 0.15, 0.5, 0.85)];
    const behind = [0.45, 0.62, 0.8].flatMap((x) => [
      subject('face', x + 0.03, 0.09, 0.08, 0.13),
      subject('person', x, 0.04, 0.16, 0.96),
    ]);
    const crop = chooseCrop(LANDSCAPE, 3, [...near, ...behind]);
    for (const { box, kind } of [...near, ...behind]) {
      if (kind === 'face') expect(holds(crop, box)).toBe(true);
    }
  });

  it('keeps the top of a tall pet with no detected face', () => {
    const crop = chooseCrop(LANDSCAPE, 3, [subject('pet', 0.5, 0.1, 0.4, 0.85)]);
    expect(crop.y).toBeLessThan(0.1);
  });

  it('ignores a tiny background head', () => {
    const face = subject('face', 0.4, 0.5, 0.2, 0.2);
    const far = subject('face', 0.9, 0.02, 0.02, 0.03);
    expect(holds(chooseCrop(LANDSCAPE, 3, [face, far]), face.box)).toBe(true);
  });

  it('stays on a close-up face that is taller than the window', () => {
    const face = subject('face', 0.2, 0.2, 0.6, 0.6);
    const crop = chooseCrop(PORTRAIT, 3, [face]);
    expect(crop.y).toBeGreaterThanOrEqual(0.2);
    expect(crop.y + crop.h).toBeLessThanOrEqual(0.8);
  });
});
