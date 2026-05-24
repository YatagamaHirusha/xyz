import { useId } from 'react';

interface LikertScaleProps {
  /** Lowest selectable value, e.g. 1. */
  min: number;
  /** Highest selectable value, e.g. 7. */
  max: number;
  /** Label for `min` (e.g. "Strongly disagree"). */
  minLabel: string;
  /** Label for `max` (e.g. "Strongly agree"). */
  maxLabel: string;
  /** Currently selected value, or undefined if unanswered. */
  value: number | undefined;
  /** Called with the newly selected value. */
  onChange: (value: number) => void;
  /** Optional accessible label for the scale (e.g. the question text). */
  ariaLabel?: string;
  /** Disable interaction (e.g. while submitting). */
  disabled?: boolean;
}

/**
 * Reusable Likert scale.
 * Renders a row of radio-style buttons from `min` to `max` with edge labels.
 * Stateless — parent owns `value`.
 */
export function LikertScale({
  min,
  max,
  minLabel,
  maxLabel,
  value,
  onChange,
  ariaLabel,
  disabled,
}: LikertScaleProps) {
  const groupId = useId();
  const values: number[] = [];
  for (let v = min; v <= max; v += 1) values.push(v);

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="likert"
    >
      <div className="likert__row">
        {values.map((v) => {
          const selected = value === v;
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-labelledby={`${groupId}-label-${v}`}
              disabled={disabled}
              className={`likert__dot${selected ? ' likert__dot--selected' : ''}`}
              onClick={() => onChange(v)}
            >
              <span id={`${groupId}-label-${v}`} className="likert__dot-label">
                {v}
              </span>
            </button>
          );
        })}
      </div>
      <div className="likert__legend">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}
