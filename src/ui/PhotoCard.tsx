import { useEffect, useRef } from 'react';
import type { LoadedPhoto } from '../load/loadPhotos';
import { orientationOf } from '../load/size';
import type { Subject } from '../types';
import { CropPreview } from './CropPreview';

const COLORS: Record<Subject['kind'], string> = {
  face: '#ff2d55',
  person: '#007aff',
  pet: '#ff9500',
  object: '#34c759',
  focus: '#00a3a3',
  salient: '#af52de',
};

/** For example "face 92%" or "pet (dog) 76%". */
function describe({ kind, label, confidence }: Subject): string {
  if (kind === 'focus') return 'main subject (stands out)';
  if (kind === 'salient') return 'scenery, busiest area';
  const name = label && label !== kind ? `${kind} (${label})` : kind;
  return `${name} ${Math.round(confidence * 100)}%`;
}

export function PhotoCard({ photo }: { photo: LoadedPhoto }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { detectionBitmap, subjects, width, height, name } = photo;

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = detectionBitmap.width;
    canvas.height = detectionBitmap.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(detectionBitmap, 0, 0);

    // Sizes are in canvas pixels, which the page then shrinks to fit the card.
    const unit = Math.max(canvas.width, canvas.height) / 300;
    context.lineWidth = unit * 1.5;
    context.font = `bold ${unit * 10}px system-ui, sans-serif`;
    context.textBaseline = 'top';

    for (const subject of subjects) {
      const x = subject.box.x * canvas.width;
      const y = subject.box.y * canvas.height;
      context.strokeStyle = COLORS[subject.kind];
      context.strokeRect(x, y, subject.box.w * canvas.width, subject.box.h * canvas.height);

      const text = describe(subject);
      context.fillStyle = COLORS[subject.kind];
      context.fillRect(x, y, context.measureText(text).width + unit * 4, unit * 13);
      context.fillStyle = '#fff';
      context.fillText(text, x + unit * 2, y + unit * 1.5);
    }
  }, [detectionBitmap, subjects]);

  return (
    <figure>
      <canvas ref={canvasRef} />
      <figcaption>
        <strong>{name}</strong>
        <span>
          {width} × {height} · {orientationOf(width, height)}
        </span>
        <ul>
          {subjects.map((subject, i) => (
            <li key={i} style={{ color: COLORS[subject.kind] }}>
              {describe(subject)}
            </li>
          ))}
        </ul>
      </figcaption>
      <CropPreview photo={photo} />
    </figure>
  );
}
