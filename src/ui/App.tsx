import { useMemo, useState, type ChangeEvent } from 'react';
import { getDetectors } from '../detect/detectors';
import { detectSubjects } from '../detect/detectSubjects';
import { rankLayouts } from '../layout/rankLayouts';
import { applySpacing, SPACING, type Spacing } from '../layout/spacing';
import { loadPhotos, releasePhoto, PHOTO_COUNT, type LoadedPhoto } from '../load/loadPhotos';
import { CollageCard } from './CollageCard';
import { PhotoCard } from './PhotoCard';
import type { Layout } from '../types';

const SPACING_LABELS: Record<Spacing, string> = { none: 'None', thin: 'Thin', wide: 'Wide' };

/** Lets a new message appear before work that blocks the page. */
const nextPaint = () => new Promise((resolve) => setTimeout(resolve, 50));

export function App() {
  const [photos, setPhotos] = useState<LoadedPhoto[]>([]);
  const [error, setError] = useState('');
  /** What is being worked on, or empty when idle. */
  const [status, setStatus] = useState('');
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [spacing, setSpacing] = useState<Spacing>('none');
  const spaced = useMemo(
    () => layouts.map((layout) => applySpacing(layout, photos, SPACING[spacing])),
    [layouts, photos, spacing],
  );
  const images = useMemo(() => new Map(photos.map((p) => [p.id, p.detectionBitmap])), [photos]);
  const originals = useMemo(() => new Map(photos.map((p) => [p.id, p.bitmap])), [photos]);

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
      setStatus('Getting ready to analyze (slowest the first time)…');
      await nextPaint();
      await getDetectors();
      for (const [i, photo] of next.entries()) {
        setStatus(`Analyzing photo ${i + 1} of ${next.length}…`);
        await nextPaint();
        photo.subjects = await detectSubjects(photo.detectionBitmap);
      }
      setStatus('Arranging your collages…');
      await nextPaint();
      const ranked = rankLayouts(next);
      photos.forEach(releasePhoto);
      setPhotos(next);
      setLayouts(ranked);
    } catch (e) {
      next.forEach(releasePhoto);
      setError(e instanceof Error ? e.message : 'Could not analyze these photos.');
    } finally {
      setStatus('');
    }
  }

  return (
    <main>
      <h1>Smart Collage Maker</h1>
      <p>Pick {PHOTO_COUNT} photos. They stay on your device.</p>
      <label className="picker">
        {layouts.length > 0 ? 'Choose other photos' : `Choose ${PHOTO_COUNT} photos`}
        <input type="file" accept="image/*,.heic,.heif" multiple disabled={status !== ''} onChange={handlePick} />
      </label>
      {status && (
        <p role="status">
          <span className="spinner" aria-hidden="true" />
          {status}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {layouts.length > 0 && (
        <fieldset>
          <legend>Spacing</legend>
          {(Object.keys(SPACING) as Spacing[]).map((option) => (
            <label key={option}>
              <input type="radio" name="spacing" checked={spacing === option} onChange={() => setSpacing(option)} />
              {SPACING_LABELS[option]}
            </label>
          ))}
        </fieldset>
      )}
      <div className="photos">
        {spaced.map((layout, i) => (
          <CollageCard key={layout.id} layout={layout} rank={i + 1} images={images} originals={originals} />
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
    </main>
  );
}
