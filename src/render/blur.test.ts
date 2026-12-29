import { describe, expect, it } from 'vitest';
import { boxBlur } from './blur';

describe('boxBlur', () => {
  it('leaves a flat color as it is', () => {
    const data = new Uint8ClampedArray(8 * 8 * 4).fill(120);
    boxBlur(data, 8, 8);
    expect(new Set(data)).toEqual(new Set([120]));
  });

  it('spreads a single bright pixel to its neighbours and keeps alpha', () => {
    const data = new Uint8ClampedArray(21 * 21 * 4).fill(0);
    const at = (x: number, y: number) => (y * 21 + x) * 4;
    data.set([255, 255, 255, 255], at(10, 10));
    boxBlur(data, 21, 21);
    expect(data[at(10, 10)]).toBeLessThan(40);
    expect(data[at(13, 12)]).toBeGreaterThan(0);
    expect(data[at(10, 10) + 3]).toBe(255);
  });
});
