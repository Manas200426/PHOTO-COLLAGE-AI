import { describe, expect, it } from 'vitest';
import { findStandout } from './standout';

type Color = [number, number, number];

/** A picture of one color with rectangles painted on it. */
function picture(background: Color, ...shapes: { x: number; y: number; w: number; h: number; color: Color }[]) {
  const size = 100;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shape = shapes.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
      data.set([...(shape?.color ?? background), 255], (y * size + x) * 4);
    }
  }
  return findStandout(data, size, size);
}

const night: Color = [20, 20, 30];
const lit: Color = [250, 240, 200];

describe('findStandout', () => {
  it('finds a lit sign in a dark photo, past smaller lights', () => {
    const box = picture(night, { x: 30, y: 40, w: 40, h: 30, color: lit }, { x: 5, y: 80, w: 3, h: 15, color: lit });
    expect(box).toEqual({ x: 0.3, y: 0.4, w: 0.4, h: 0.3 });
  });

  it('finds nothing in a plain picture', () => {
    expect(picture(night)).toBeNull();
  });

  it('does not take a sky for the subject', () => {
    expect(picture([60, 90, 40], { x: 0, y: 0, w: 100, h: 30, color: [170, 210, 250] })).toBeNull();
  });

  it('finds nothing when several things compete', () => {
    const dots = [10, 45, 80].map((x) => ({ x, y: 40, w: 15, h: 15, color: lit }));
    expect(picture(night, ...dots)).toBeNull();
  });
});
