type Props<T extends string> = {
  name: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/** A labelled row of radio buttons. */
export function Choice<T extends string>({ name, options, value, onChange, disabled }: Props<T>) {
  return (
    <fieldset disabled={disabled}>
      <legend>{name}</legend>
      {(Object.keys(options) as T[]).map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
          {options[option]}
        </label>
      ))}
    </fieldset>
  );
}
