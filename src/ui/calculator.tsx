import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { evaluate } from '../domain/calc';
import { formatRupees, sumHint, toInputText } from './format';
import { Sheet } from './components';
import { Icon } from './icons';

const KEYS: { label: string; key: string; name: string; kind?: 'op' | 'fn' }[][] = [
  [{ label: 'C', key: 'C', name: 'Clear', kind: 'fn' }, { label: '⌫', key: 'B', name: 'Delete', kind: 'fn' }, { label: '÷', key: '÷', name: 'Divide', kind: 'op' }, { label: '×', key: '×', name: 'Times', kind: 'op' }],
  [{ label: '7', key: '7', name: '7' }, { label: '8', key: '8', name: '8' }, { label: '9', key: '9', name: '9' }, { label: '−', key: '−', name: 'Minus', kind: 'op' }],
  [{ label: '4', key: '4', name: '4' }, { label: '5', key: '5', name: '5' }, { label: '6', key: '6', name: '6' }, { label: '+', key: '+', name: 'Plus', kind: 'op' }],
  [{ label: '1', key: '1', name: '1' }, { label: '2', key: '2', name: '2' }, { label: '3', key: '3', name: '3' }, { label: '=', key: '=', name: 'Equals', kind: 'fn' }],
  [{ label: '0', key: '0', name: '0' }, { label: '00', key: '00', name: 'Double zero' }, { label: '.', key: '.', name: 'Point' }, { label: '(', key: '(', name: 'Open bracket', kind: 'fn' }],
];

/** A pocket calculator in a sheet. "Use" hands back the answer as plain rupees text, ready for an amount box. */
export function CalcSheet({ start, onUse, onClose }: { start?: string; onUse: (text: string) => void; onClose: () => void }): ReactNode {
  const [expr, setExpr] = useState(start && /^[\d.,+\-−×÷x*/() ]+$/.test(start) ? start.replace(/,/g, '').replace(/x/gi, '×') : '');
  const value = expr ? evaluate(expr) : null;
  const press = (key: string): void => {
    if (key === 'C') setExpr('');
    else if (key === 'B') setExpr((e) => e.slice(0, -1));
    else if (key === '=') { if (value !== null) setExpr(String(value)); }
    else setExpr((e) => e + key);
  };
  const usable = value !== null && value > 0;
  return (
    <Sheet over title="Calculator" onClose={onClose}>
      <div className="calc-screen" aria-live="polite">
        <div className="calc-expr" aria-label="Sum">{expr || '0'}</div>
        <div className="calc-result">{value !== null ? `= ${formatRupees(Math.round(value * 100))}` : expr ? 'Not a sum yet' : ' '}</div>
      </div>
      <div className="calc-pad">
        {KEYS.flat().map((k) => (
          <button type="button" key={k.name} className={`calc-key${k.kind ? ` ${k.kind}` : ''}`} aria-label={k.name} onClick={() => press(k.key)}>{k.label}</button>
        ))}
      </div>
      <button type="button" className="btn primary block" style={{ marginTop: 12 }} disabled={!usable} onClick={() => onUse(toInputText(Math.round((value as number) * 100)))}>
        {usable ? `Use ${formatRupees(Math.round((value as number) * 100))}` : 'Use'}
      </button>
    </Sheet>
  );
}

type AmountInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: string; onChange: (value: string) => void };

/** An amount box that also takes sums ("50+70") and has a calculator button. */
export function AmountInput({ value, onChange, className = 'fx', ...rest }: AmountInputProps): ReactNode {
  const [open, setOpen] = useState(false);
  const hint = sumHint(value);
  return (
    <>
      <div className="amtbox">
        <input {...rest} className={className} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="calcbtn" aria-label="Calculator" onClick={() => setOpen(true)}>{Icon.calc}</button>
      </div>
      {hint && <div className="sumhint" aria-live="polite">{hint}</div>}
      {open && <CalcSheet start={value} onClose={() => setOpen(false)} onUse={(t) => { onChange(t); setOpen(false); }} />}
    </>
  );
}
