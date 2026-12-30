import type { Subject } from '../types';
import { dropAnimalFaces, isProminent, kindOfLabel, mergeFaces, normalizeBox } from './convert';
import { getDetectors } from './detectors';
import { findMainThing } from './mainThing';

/** Finds what matters in a photo. Pass the downscaled copy. */
export async function detectSubjects(bitmap: ImageBitmap): Promise<Subject[]> {
  const detectors = await getDetectors();
  const { width, height } = bitmap;

  const objects: Subject[] = detectors.objects.detect(bitmap).detections.map((d) => {
    const { categoryName, score } = d.categories[0];
    return {
      kind: kindOfLabel(categoryName),
      label: categoryName,
      confidence: score,
      box: normalizeBox(d.boundingBox!, width, height),
    };
  });

  const faces: Subject[] = detectors.faces.flatMap((detector) =>
    detector.detect(bitmap).detections.map((d) => ({
      kind: 'face' as const,
      confidence: d.categories[0].score,
      box: normalizeBox(d.boundingBox!, width, height),
    })),
  );

  const subjects = [...dropAnimalFaces(mergeFaces(faces), objects), ...objects];
  // Anything tiny is dropped here, or it would steer the crop away from the real subject.
  return subjects.some(isProminent) ? subjects : [await findMainThing(bitmap)];
}
