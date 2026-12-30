import { COLORS, CORNERS, STYLES, THICKNESS, type BorderChoice } from '../style/borders';
import { Choice } from './Choice';

type Props = { value: BorderChoice; onChange: (value: BorderChoice) => void };

export function BorderPicker({ value, onChange }: Props) {
  const { style } = value;
  return (
    <>
      <Choice name="Border" options={STYLES} value={style} onChange={(style) => onChange({ ...value, style })} />
      {style !== 'none' && (
        <>
          <Choice
            name="Thickness"
            options={THICKNESS}
            value={value.thickness}
            onChange={(thickness) => onChange({ ...value, thickness })}
          />
          {style !== 'film' && (
            <Choice
              name="Colour"
              options={COLORS[style] as Record<string, string>}
              value={value.colors[style]}
              onChange={(color) => onChange({ ...value, colors: { ...value.colors, [style]: color } })}
            />
          )}
        </>
      )}
      {(style === 'clean' || style === 'match') && (
        <Choice
          name="Corners"
          options={CORNERS}
          value={value.corners}
          onChange={(corners) => onChange({ ...value, corners })}
        />
      )}
    </>
  );
}
