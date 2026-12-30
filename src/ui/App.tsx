import { useMemo, useState, type ChangeEvent } from 'react';
import { panPhoto, swapPhotos } from '../edit/edit';
import { aspectOf, CANVASES, type CanvasShape } from '../layout/canvas';
import { applyFrame } from '../layout/border';
import { loadPhotos, releasePhoto, MAX_PHOTOS, MIN_PHOTOS, type LoadedPhoto } from '../load/loadPhotos';
import type { Layout } from '../types';
import { borderFor, DEFAULT_BORDER } from '../style/borders';
import { paletteFrom } from '../style/palette';
import { analyze, rearrange } from '../worker/analyze';
import { BorderPicker } from './BorderPicker';
import { Choice } from './Choice';
import { CollageCard } from './CollageCard';
import { PhotoCard } from './PhotoCard';
import { samplePixels } from './samplePixels';

const SHAPE_LABELS = Object.fromEntries(
  Object.entries(CANVASES).map(([key, { label }]) => [key, label]),
) as Record<CanvasShape, string>;

export function App() {
  const [photos, setPhotos] = useState<LoadedPhoto[]>([]);
  const [error, setError] = useState('');
  /** What is being worked on, or empty when idle. */
  const [status, setStatus] = useState('');
  const [shape, setShape] = useState<CanvasShape>('square');
  const [border, setBorder] = useState(DEFAULT_BORDER);
  /** The collages as the app arranged them, and as they are after any edits. */
  const [ranked, setRanked] = useState<Layout[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const palette = useMemo(() => paletteFrom(photos.map((p) => samplePixels(p.detectionBitmap))), [photos]);
  const { frame, paint } = useMemo(() => borderFor(border, palette), [border, palette]);
  const framed = useMemo(() => layouts.map((layout) => applyFrame(layout, photos, frame)), [layouts, photos, frame]);
  const images = useMemo(() => new Map(photos.map((p) => [p.id, p.detectionBitmap])), [photos]);
  const originals = useMemo(() => new Map(photos.map((p) => [p.id, p.bitmap])), [photos]);

  function show(next: Layout[]) {
    setRanked(next);
    setLayouts(next);
  }

  async function handlePick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const files = Array.from(input.files ?? []);
    input.value = ''; // lets the same files be picked again
    if (files.length === 0) return;

    setError('');
    setStatus('Opening photos…');
    let next: LoadedPhoto[] = [];
    try {
      next = await loadPhotos(files);
      const result = await analyze(next, aspectOf(shape), setStatus);
      next.forEach((photo, i) => {
        photo.subjects = result.subjects[i];
        photo.look = result.looks?.[i];
      });
      photos.forEach(releasePhoto);
      setPhotos(next);
      show(result.layouts);
    } catch (e) {
      next.forEach(releasePhoto);
      setError(e instanceof Error ? e.message : 'Could not analyze these photos.');
    } finally {
      setStatus('');
    }
  }

  async function handleShape(next: CanvasShape) {
    const previous = shape;
    setShape(next);
    if (photos.length === 0) return;
    setError('');
    setStatus('Arranging your collages…');
    try {
      show((await rearrange(photos, aspectOf(next), setStatus)).layouts);
    } catch (e) {
      setShape(previous);
      setError((e as Error).message);
    } finally {
      setStatus('');
    }
  }

  const change = (index: number, update: (layout: Layout) => Layout) =>
    setLayouts((current) => current.map((layout, i) => (i === index ? update(layout) : layout)));

  return (
    <main className={layouts.length > 0 ? undefined : 'empty'}>
      <div className="ambient" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="intro">
        <h1>Smart Collage Maker</h1>
        <p>
          Pick {MIN_PHOTOS} to {MAX_PHOTOS} photos. They stay on your device.
        </p>
        {/* Once there are collages, downloading is the main action and this steps back. */}
        <label className={layouts.length > 0 ? 'picker secondary' : 'picker'}>
          {layouts.length > 0 ? 'Choose other photos' : 'Choose photos'}
          <input type="file" accept="image/*,.heic,.heif" multiple disabled={status !== ''} onChange={handlePick} />
        </label>
      </div>
      <div className="controls">
        <Choice name="Size" options={SHAPE_LABELS} value={shape} onChange={handleShape} disabled={status !== ''} />
        {layouts.length > 0 && <BorderPicker value={border} onChange={setBorder} />}
      </div>
      {status && (
        <p role="status">
          <span className="spinner" aria-hidden="true" />
          {status}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {status && layouts.length === 0 && (
        <div className="photos" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <figure key={n}>
              <span className="skeleton" />
            </figure>
          ))}
        </div>
      )}
      <div className="photos">
        {framed.map((layout, i) => (
          <CollageCard
            // A new arrangement starts with editing switched off.
            key={`${shape}:${layout.id}`}
            layout={layout}
            rank={i + 1}
            images={images}
            originals={originals}
            paint={paint}
            onSwap={(a, b) => change(i, (l) => swapPhotos(l, a, b, photos))}
            onPan={(cell, dx, dy) => change(i, (l) => panPhoto(l, cell, dx, dy))}
            onReset={() => change(i, () => ranked[i])}
          />
        ))}
      </div>
      {photos.length > 0 && (
        <details>
          <summary>What was detected, and crop previews</summary>
          <div className="photos">
            {photos.map((photo) => (
              <PhotoCard key={photo.id} photo={photo} />
            ))}
          </div>
        </details>
      )}
      <footer>
        <a href="/privacy.html">Privacy</a>
      </footer>
    </main>
  );
}
