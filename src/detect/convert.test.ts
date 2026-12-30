import { describe, expect, it } from 'vitest';
import type { Box, Subject } from '../types';
import { dropAnimalFaces, isProminent, kindOfLabel, mergeFaces, normalizeBox } from './convert';

const subject = (kind: Subject['kind'], box: Box, confidence = 0.9): Subject => ({ kind, box, confidence });

describe('kindOfLabel', () => {
  it('sorts model labels into people, pets and objects', () => {
    expect(kindOfLabel('person')).toBe('person');
    expect(kindOfLabel('dog')).toBe('pet');
    expect(kindOfLabel('clock')).toBe('object');
  });
});

describe('normalizeBox', () => {
  it('scales to 0..1 and clips to the photo', () => {
    const box = normalizeBox({ originX: -100, originY: 250, width: 600, height: 500 }, 1000, 500);
    expect(box).toEqual({ x: 0, y: 0.5, w: 0.5, h: 0.5 });
  });
});

describe('mergeFaces', () => {
  it('keeps one box per face, the most confident one', () => {
    const faces = [
      subject('face', { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, 0.6),
      subject('face', { x: 0.11, y: 0.1, w: 0.2, h: 0.2 }, 0.9),
      subject('face', { x: 0.6, y: 0.1, w: 0.2, h: 0.2 }, 0.7),
    ];
    expect(mergeFaces(faces).map((f) => f.confidence)).toEqual([0.9, 0.7]);
  });
});

describe('dropAnimalFaces', () => {
  const face = subject('face', { x: 0.2, y: 0.2, w: 0.1, h: 0.1 });
  const around = { x: 0.1, y: 0.1, w: 0.5, h: 0.5 };

  it('drops a face found on a pet', () => {
    expect(dropAnimalFaces([face], [subject('pet', around)])).toEqual([]);
  });

  it('keeps it when a person is there too', () => {
    expect(dropAnimalFaces([face], [subject('pet', around), subject('person', around)])).toEqual([face]);
  });
});

describe('isProminent', () => {
  it('passes over tiny figures in the distance', () => {
    expect(isProminent(subject('person', { x: 0.7, y: 0.93, w: 0.04, h: 0.06 }))).toBe(false);
    expect(isProminent(subject('person', { x: 0.3, y: 0.3, w: 0.2, h: 0.5 }))).toBe(true);
    expect(isProminent(subject('face', { x: 0.3, y: 0.3, w: 0.05, h: 0.05 }))).toBe(true);
  });
});
