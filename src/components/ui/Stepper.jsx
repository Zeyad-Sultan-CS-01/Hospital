import Icon from './Icon.jsx';

/**
 * Accessible progress indicator for a multi-step flow.
 *
 * @param {{
 *   steps: Array<{ label: string }>,
 *   current: number,
 *   onSelect?: (step: number) => void,
 * }} props
 */
export default function Stepper({ steps, current, onSelect }) {
  return (
    <ol className="stepper" aria-label="خطوات الحجز">
      {steps.map((step, index) => {
        const number = index + 1;
        const state = number === current ? 'current' : number < current ? 'done' : 'upcoming';
        const canJump = state === 'done' && typeof onSelect === 'function';

        const content = (
          <>
            <span className="stepper__index" aria-hidden="true">
              {state === 'done' ? <Icon name="check" size={14} /> : number}
            </span>
            <span className="stepper__label">{step.label}</span>
          </>
        );

        return (
          <li
            key={step.label}
            className={`stepper__item stepper__item--${state}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            {canJump ? (
              <button type="button" className="stepper__button" onClick={() => onSelect(number)}>
                {content}
              </button>
            ) : (
              <span className="stepper__button">{content}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
