import { describe, expect, it } from 'vitest';
import type { Box, Cell, Subject } from '../types';
import { claimOnSpace, scoreCells, type ScoredPhoto } from './score';

const full: Box = { x: 0, y: 0, w: 1, h: 1 };
const third = (i: number): Box => ({ x: i / 3, y: 0, w: 1 / 3, h: 1 });
const cell = (i: number, crop: Box = full): Cell => ({ photoId: `${i}`, rect: third(i), crop });
const photo = (subjects: Subject[] = []): ScoredPhoto => ({ id: 'p', subjects });
const face = (x: number, size = 0.3): Subject => ({
  kind: 'face',
  box: { x, y: 0.4, w: size, h: size },
  confidence: 0.9,
});
const empty = [photo(), photo(), photo()];

describe('scoreCells', () => {
  it('gives 100 when nothing is lost', () => {
    const { score } = scoreCells(empty, [cell(0), cell(1), cell(2)]);
    expect(score).toBeCloseTo(100);
  });

  it('charges for cropped photo area', () => {
    const half = { x: 0, y: 0, w: 0.5, h: 1 };
    const { breakdown } = scoreCells(empty, [cell(0, half), cell(1, half), cell(2, half)]);
    expect(breakdown.cropLoss).toBeCloseTo(10);
  });

  it('ranks a squeezed strip below an even share of the cropping', () => {
    const wide = (w: number): Box => ({ x: (1 - w) / 2, y: 0, w, h: 1 });
    // Both lose the same on average: one photo alone, or all three a little.
    const strip = scoreCells(empty, [cell(0, wide(0.3)), cell(1), cell(2)]);
    const even = scoreCells(empty, [cell(0, wide(23 / 30)), cell(1, wide(23 / 30)), cell(2, wide(23 / 30))]);
    expect(strip.breakdown.cropLoss).toBeCloseTo(even.breakdown.cropLoss);
    expect(even.breakdown.squeeze).toBe(0);
    expect(strip.score).toBeLessThan(even.score - 10);
  });

  it('judges faces by the worst one, not the average', () => {
    const crop = { x: 0, y: 0, w: 0.7, h: 1 };
    const one = [photo([face(0.65)]), photo(), photo()];
    const many = [photo([face(0.65), face(0.05), face(0.35)]), photo(), photo()];
    const cells = [cell(0, crop), cell(1), cell(2)];
    expect(scoreCells(many, cells).breakdown.faceCut).toBeCloseTo(scoreCells(one, cells).breakdown.faceCut);
    expect(scoreCells(one, cells).breakdown.faceCut).toBeGreaterThan(30);
  });

  it('charges for a face too small to see', () => {
    const { breakdown } = scoreCells([photo([face(0.5, 0.02)]), photo(), photo()], [cell(0), cell(1), cell(2)]);
    expect(breakdown.smallSubject).toBeGreaterThan(5);
  });

  it('charges when the photo with more in it gets the same space', () => {
    const { breakdown } = scoreCells([photo([face(0.3)]), photo(), photo()], [cell(0), cell(1), cell(2)]);
    expect(breakdown.imbalance).toBeGreaterThan(0);
  });
});

describe('imbalance with many photos', () => {
  it('charges for one cell taking over the collage', () => {
    const five = Array.from({ length: 5 }, () => photo());
    const strip = (x: number, w: number): Cell => ({ photoId: 'p', rect: { x, y: 0, w, h: 1 }, crop: full });
    const even = [0, 1, 2, 3, 4].map((i) => strip(i / 5, 1 / 5));
    const hog = [strip(0, 0.6), ...[0, 1, 2, 3].map((i) => strip(0.6 + i / 10, 1 / 10))];
    expect(scoreCells(five, even).breakdown.imbalance).toBeCloseTo(0);
    expect(scoreCells(five, hog).breakdown.imbalance).toBeGreaterThan(9);
  });
});

describe('claimOnSpace', () => {
  it('is larger for a group than for one face, and for a face than for nothing', () => {
    expect(claimOnSpace([face(0.1, 0.2), face(0.5, 0.2)])).toBeGreaterThan(claimOnSpace([face(0.1)]));
    expect(claimOnSpace([face(0.1)])).toBeGreaterThan(claimOnSpace([]));
  });
});

describe('narrow cells', () => {
  const square = (w: number): Cell => ({ photoId: 'a', rect: { x: 0, y: 0, w, h: 1 }, crop: { x: 0, y: 0, w, h: 1 } });

  it('charges a cropped photo in a thin strip', () => {
    expect(scoreCells([photo()], [square(0.3)]).breakdown.narrow).toBeGreaterThan(10);
    expect(scoreCells([photo()], [square(0.6)]).breakdown.narrow).toBe(0);
  });

  it('does not charge a thin cell that shows its whole photo', () => {
    expect(scoreCells([photo()], [{ ...square(0.3), crop: full }]).breakdown.narrow).toBe(0);
  });
});

describe('similar photos', () => {
  const group = photo([face(0.05, 0.2), face(0.4, 0.2), face(0.75, 0.2)]);
  const columns = [cell(0), cell(1), cell(2)];

  it('charges for two group photos next to each other', () => {
    expect(scoreCells([group, group, photo()], columns).breakdown.lookalikes).toBeGreaterThan(0);
    expect(scoreCells([group, photo(), group], columns).breakdown.lookalikes).toBe(0);
  });

  it('tells similar photos by their colors', () => {
    const tinted = (value: number): ScoredPhoto => ({ ...photo(), look: Array(192).fill(value) });
    expect(scoreCells([tinted(100), tinted(110), tinted(200)], columns).breakdown.lookalikes).toBeGreaterThan(0);
    expect(scoreCells([tinted(100), tinted(200), tinted(110)], columns).breakdown.lookalikes).toBe(0);
  });
});
