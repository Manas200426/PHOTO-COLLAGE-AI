import { useEffect, useRef } from 'react';
import { drawCollage } from '../render/drawCollage';
import type { Layout } from '../types';

const PREVIEW_SIZE = 900;

const LABELS: Record<string, string> = {
  faceCut: 'Faces or hair cut',
  subjectCut: 'People, pets or objects cut',
  cropLoss: 'Photo area cropped away',
  smallSubject: 'Subjects too small',
  imbalance: 'Space not matching importance',
};

type Props = { layout: Layout; rank: number; images: Map<string, ImageBitmap> };

export function CollageCard({ layout, rank, images }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = canvas.height = PREVIEW_SIZE;
    drawCollage(canvas.getContext('2d')!, layout, images, PREVIEW_SIZE);
  }, [layout, images]);

  return (
    <figure>
      <canvas ref={canvasRef} className="collage" />
      <figcaption>
        <strong>
          #{rank} · score {layout.score.toFixed(1)}
        </strong>
        <table>
          <tbody>
            {Object.entries(layout.breakdown).map(([name, points]) => (
              <tr key={name}>
                <td>{LABELS[name]}</td>
                <td>{points < 0.05 ? '0' : `−${points.toFixed(1)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}
