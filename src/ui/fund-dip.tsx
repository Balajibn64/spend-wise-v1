import type { ReactNode } from 'react';
import { formatRupees } from './format';
import { useApp } from './app-context';
import { Sheet } from './components';

/** Asks what to do when a payment would take the Emergency fund's account below the fund. */
export function FundDipView(): ReactNode {
  const { fundDip, answerFundDip } = useApp();
  if (!fundDip) return null;
  const { accountName, after, fund, release } = fundDip;
  return (
    <Sheet over title="This dips into your fund" onClose={() => answerFundDip('cancel')}>
      <div className="sec-text" style={{ marginTop: 4 }}>
        This leaves {accountName} with {formatRupees(Math.max(after, 0))}, and your Emergency fund is {formatRupees(fund)}. Part of the fund would be spent.
      </div>
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={() => answerFundDip('release')}>Save, and take {formatRupees(release)} out of the fund</button>
      <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => answerFundDip('keep')}>Save, keep the fund as it is</button>
      <button type="button" className="btn quiet block" style={{ marginTop: 10 }} onClick={() => answerFundDip('cancel')}>Cancel</button>
    </Sheet>
  );
}
