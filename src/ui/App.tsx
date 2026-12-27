import { useMemo, useState, type ChangeEvent } from 'react';
import { detectSubjects } from '../detect/detectSubjects';
import { rankLayouts } from '../layout/rankLayouts';
import { loadPhotos, releasePhoto, PHOTO_COUNT, type LoadedPhoto } from '../load/loadPhotos';
import { CollageCard } from './CollageCard';
import { PhotoCard } from './PhotoCard';

export function App() {
  const [photos, setPhotos] = useState<LoadedPhoto[]>([]);
  const [error, setError] = useState('');
  /** What is being worked on, or empty when idle. */
  const [status, setStatus] = useState('');
  const layouts = useMemo(() => (photos.length > 0 ? rankLayouts(photos) : []), [photos]);
  const images = useMemo(() => new Map(photos.map((p) => [p.id, p.detectionBitmap])), [photos]);
  const originals = useMemo(() => new Map(photos.map((p) => [p.id, p.bitmap])), [photos]);

  async function handlePick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const files = Array.from(input.files ?? []);
    input.value = ''; // lets the same files be picked again
    if (files.length === 0) return;

    setError('');
    setStatus('Loading photos…');
    let next: LoadedPhoto[] = [];
    try {
      next = await loadPhotos(files);
      setStatus('Looking for faces, people and objects…');
      // Lets the message appear before detection, which blocks the page while it runs.
      await new Promise((resolve) => setTimeout(resolve, 50));
      for (const photo of next) photo.subjects = await detectSubjects(photo.detectionBitmap);
      photos.forEach(releasePhoto);
      setPhotos(next);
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
      <input type="file" accept="image/*,.heic,.heif" multiple disabled={status !== ''} onChange={handlePick} />
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="photos">
        {layouts.map((layout, i) => (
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
