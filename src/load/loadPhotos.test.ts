import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPhotos } from './loadPhotos';

const file = (name: string) => new File(['x'], name);
const fakeBitmap = () => ({ width: 4000, height: 3000, close: vi.fn() });

afterEach(() => vi.unstubAllGlobals());

describe('loadPhotos', () => {
  it('asks for 2 to 9 photos', async () => {
    await expect(loadPhotos([file('a.jpg')])).rejects.toThrow('Pick 2 to 9 photos. You picked 1.');
    const ten = Array.from({ length: 10 }, (_, i) => file(`${i}.jpg`));
    await expect(loadPhotos(ten)).rejects.toThrow('You picked 10.');
  });

  it('explains a HEIC failure and frees the photos that did load', async () => {
    const opened: ReturnType<typeof fakeBitmap>[] = [];
    vi.stubGlobal('createImageBitmap', async (source: unknown) => {
      if (source instanceof File && source.name.endsWith('.heic')) throw new Error('bad');
      const bitmap = fakeBitmap();
      opened.push(bitmap);
      return bitmap;
    });

    await expect(loadPhotos([file('a.jpg'), file('b.heic'), file('c.jpg')])).rejects.toThrow('HEIC');
    expect(opened).toHaveLength(4);
    opened.forEach((bitmap) => expect(bitmap.close).toHaveBeenCalled());
  });
});
