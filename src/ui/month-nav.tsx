import type { ReactNode } from 'react';
import type { Period } from '../domain/periods';
import { Icon } from './icons';

/** The month in the top bar with arrows to step to the one before or after it. Tapping the month changes how months are counted. */
export function MonthNav({ period, canNext, onShift, onPick }: { period: Period; canNext: boolean; onShift: (n: -1 | 1) => void; onPick: () => void }): ReactNode {
  const kind = period.cycle ? 'Pay cycle' : 'Calendar month';
  return (
    <span className="month-nav">
      <button type="button" aria-label="Previous month" onClick={() => onShift(-1)}>{Icon.back}</button>
      <button type="button" className="mp" aria-label={`${period.label}, ${kind.toLowerCase()}. Change how months are counted`} onClick={onPick}>{period.label}<small>{kind}</small></button>
      <button type="button" aria-label="Next month" disabled={!canNext} onClick={() => onShift(1)}>{Icon.next}</button>
    </span>
  );
}
