import { describe, expect, it } from 'vitest';
import { fitLongSide, orientationOf } from './size';

describe('orientationOf', () => {
  it('names portrait, landscape and square', () => {
    expect(orientationOf(3000, 4000)).toBe('portrait');
    expect(orientationOf(4000, 3000)).toBe('landscape');
    expect(orientationOf(1000, 1000)).toBe('square');
  });
});

describe('fitLongSide', () => {
  it('shrinks the long side and keeps the shape', () => {
    expect(fitLongSide(4000, 3000, 1024)).toEqual({ width: 1024, height: 768 });
    expect(fitLongSide(3000, 4000, 1024)).toEqual({ width: 768, height: 1024 });
  });

  it('never enlarges a small photo', () => {
    expect(fitLongSide(640, 480, 1024)).toEqual({ width: 640, height: 480 });
  });

  it('keeps very thin images at least 1px wide', () => {
    expect(fitLongSide(20000, 2, 1024)).toEqual({ width: 1024, height: 1 });
  });
});
