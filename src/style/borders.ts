import { NO_FRAME, type Frame } from '../layout/border';
import type { Paint } from '../render/drawCollage';
import type { Palette } from './palette';

export const STYLES = { none: 'None', clean: 'Clean', match: 'Match my photos', polaroid: 'Polaroid' };
export const THICKNESS = { thin: 'Thin', medium: 'Medium', wide: 'Wide' };
export const CORNERS = { square: 'Square', rounded: 'Rounded' };
/** The color choices offered by each style. */
export const COLORS = {
  none: {},
  clean: { white: 'White', black: 'Black', cream: 'Cream' },
  match: { gradient: 'Gradient', soft: 'Soft', deep: 'Deep' },
  polaroid: { cream: 'Cream', black: 'Black', photos: 'My photos' },
};

export type BorderChoice = {
  style: keyof typeof STYLES;
  thickness: keyof typeof THICKNESS;
  corners: keyof typeof CORNERS;
  /** One choice per style, so switching styles remembers it. */
  colors: { clean: string; match: string; polaroid: string };
};

export const DEFAULT_BORDER: BorderChoice = {
  style: 'none',
  thickness: 'medium',
  corners: 'square',
  colors: { clean: 'white', match: 'gradient', polaroid: 'cream' },
};

const SOLID: Record<string, string> = { white: '#ffffff', black: '#111111', cream: '#f4ecdc' };
const GAP = { thin: 0.008, medium: 0.018, wide: 0.032 };
const PRINT_SIDE = { thin: 0.008, medium: 0.012, wide: 0.018 };
const CORNER_RADIUS = 0.022;

/** The space to leave and how to paint it, for what the user picked. */
export function borderFor(
  { style, thickness, corners, colors }: BorderChoice,
  palette: Palette,
): { frame: Frame; paint: Paint } {
  const radius = corners === 'rounded' ? CORNER_RADIUS : 0;
  switch (style) {
    case 'none':
      return { frame: NO_FRAME, paint: { background: '#ffffff', radius: 0 } };
    case 'clean':
      return { frame: { gap: GAP[thickness], side: 0 }, paint: { background: SOLID[colors.clean], radius } };
    case 'match': {
      const background = colors.match === 'soft' ? palette.soft : colors.match === 'deep' ? palette.deep : palette.gradient;
      return { frame: { gap: GAP[thickness], side: 0 }, paint: { background, radius } };
    }
    case 'polaroid': {
      const background = colors.polaroid === 'photos' ? palette.gradient : SOLID[colors.polaroid];
      return { frame: { gap: GAP.thin * 1.5, side: PRINT_SIDE[thickness] }, paint: { background, radius: 0 } };
    }
  }
}
