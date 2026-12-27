import { useState, type ChangeEvent } from 'react';
import { loadPhotos, releasePhoto, PHOTO_COUNT, type LoadedPhoto } from '../load/loadPhotos';
import { PhotoCard } from './PhotoCard';

export function App() {
  const [photos, setPhotos] = useState<LoadedPhoto[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handlePick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const files = Array.from(input.files ?? []);
    input.value = ''; // lets the same files be picked again
    if (files.length === 0) return;

    setError('');
    setLoading(true);
    try {
      const next = await loadPhotos(files);
      photos.forEach(releasePhoto);
      setPhotos(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Smart Collage Maker</h1>
      <p>Pick {PHOTO_COUNT} photos. They stay on your device.</p>
      <input type="file" accept="image/*,.heic,.heif" multiple disabled={loading} onChange={handlePick} />
      {loading && <p role="status">Loading photos…</p>}
      {error && <p role="alert">{error}</p>}
      <div className="photos">
        {photos.map((photo) => (
          <PhotoCard key={photo.id} photo={photo} />
        ))}
      </div>
    </main>
  );
}
