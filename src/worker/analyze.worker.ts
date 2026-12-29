import './blockOutside'; // must stay first
import { detectSubjects } from '../detect/detectSubjects';
import { getDetectors } from '../detect/detectors';
import { rankLayouts } from '../layout/rankLayouts';
import type { Subject } from '../types';
import type { AnalyzeRequest, WorkerMessage } from './messages';

const send = (message: WorkerMessage) => self.postMessage(message);
const progress = (message: string) => send({ type: 'progress', message });

self.onmessage = async ({ data }: MessageEvent<AnalyzeRequest>) => {
  try {
    progress('Getting ready to analyze (slowest the first time)…');
    await getDetectors();

    const subjects: Subject[][] = [];
    for (const [i, bitmap] of data.bitmaps.entries()) {
      progress(`Analyzing photo ${i + 1} of ${data.bitmaps.length}…`);
      subjects.push(await detectSubjects(bitmap));
      bitmap.close();
    }

    progress('Arranging your collages…');
    const layouts = rankLayouts(data.photos.map((photo, i) => ({ ...photo, subjects: subjects[i] })));
    send({ type: 'done', subjects, layouts });
  } catch (error) {
    send({ type: 'error', message: error instanceof Error ? error.message : 'Could not analyze these photos.' });
  }
};
