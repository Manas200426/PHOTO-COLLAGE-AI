import './blockOutside'; // must stay first
import { detectSubjects } from '../detect/detectSubjects';
import { getDetectors } from '../detect/detectors';
import { rankLayouts } from '../layout/rankLayouts';
import type { Subject } from '../types';
import type { AnalyzeRequest, WorkerMessage, WorkerRequest } from './messages';

const send = (message: WorkerMessage) => self.postMessage(message);
const progress = (message: string) => send({ type: 'progress', message });

/** An 8 by 8 thumbnail's colors, without the alpha. */
function lookOf(bitmap: ImageBitmap): number[] {
  const context = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0, 8, 8);
  return Array.from(context.getImageData(0, 0, 8, 8).data).filter((_, i) => i % 4 !== 3);
}

async function analyzePhotos({ bitmaps, photos, aspect }: AnalyzeRequest) {
  progress('Getting ready to analyze (slowest the first time)…');
  await getDetectors();

  const subjects: Subject[][] = [];
  const looks: number[][] = [];
  for (const [i, bitmap] of bitmaps.entries()) {
    progress(`Analyzing photo ${i + 1} of ${bitmaps.length}…`);
    subjects.push(await detectSubjects(bitmap));
    looks.push(lookOf(bitmap));
    bitmap.close();
  }

  progress('Arranging your collages…');
  const layouts = rankLayouts(
    photos.map((photo, i) => ({ ...photo, subjects: subjects[i], look: looks[i] })),
    aspect,
  );
  send({ type: 'done', subjects, looks, layouts });
}

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    if (data.type === 'analyze') {
      await analyzePhotos(data);
    } else {
      progress('Arranging your collages…');
      const layouts = rankLayouts(data.photos, data.aspect);
      send({ type: 'done', subjects: data.photos.map((p) => p.subjects), layouts });
    }
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : 'Could not analyze these photos.' });
  }
};
