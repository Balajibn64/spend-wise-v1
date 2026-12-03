import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useApp } from './app-context';
import { FundDipView } from './fund-dip';
import { NavHost, ToastView } from './components';
import { useRoute } from './router';
import { useSwipeTabs } from './swipe';
import { Accounts, AccountDetail, BalanceCheck, Fund } from './screens/accounts';
import { Add } from './screens/add';
import { Entries, EntryDetail } from './screens/entries';
import { Home } from './screens/home';
import { CategoryDetail, Insights } from './screens/insights';
import { Onboarding } from './screens/onboarding';
import { People, Person } from './screens/people';
import { PeriodDetail } from './screens/period-detail';
import { CommitmentEdit, SeettuDetail, Upcoming } from './screens/upcoming';

// Rarely used screens load only when opened, which keeps the first load small.
const ImportWizard = lazy(() => import('./screens/import-wizard').then((m) => ({ default: m.ImportWizard })));
const Alerts = lazy(() => import('./screens/settings').then((m) => ({ default: m.Alerts })));
const Settings = lazy(() => import('./screens/settings').then((m) => ({ default: m.Settings })));
const SettingsPage = lazy(() => import('./screens/settings').then((m) => ({ default: m.SettingsPage })));

/** Apply the chosen theme and text size to the whole page. */
function useAppearance(): void {
  const { settings } = useApp();
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (): void => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0A4A64' : '#0B6F93');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);
  useEffect(() => { document.documentElement.style.fontSize = `${settings.textScale * 100}%`; }, [settings.textScale]);
}

function Routes(): ReactNode {
  const nav = useRoute();
  const { settings } = useApp();
  useSwipeTabs(nav);
  const [a, b, c] = nav.seg;
  if (!settings.onboardingDone) return <Onboarding nav={nav} />;
  switch (a) {
    case undefined: return <Home nav={nav} />;
    case 'entries': return <Entries nav={nav} />;
    case 'entry': return <EntryDetail nav={nav} id={b ?? ''} />;
    case 'people': return <People nav={nav} />;
    case 'person': return <Person nav={nav} id={b ?? ''} />;
    case 'insights': return <Insights nav={nav} />;
    case 'spent': return <PeriodDetail key="spent" nav={nav} kind="spent" periodKey={b ?? ''} />;
    case 'income': return <PeriodDetail key="income" nav={nav} kind="income" periodKey={b ?? ''} />;
    case 'category': return <CategoryDetail nav={nav} id={b ?? ''} {...(c ? { month: c } : {})} />;
    case 'add': return <Add nav={nav} />;
    case 'upcoming': return <Upcoming nav={nav} />;
    case 'seettu': return <SeettuDetail nav={nav} />;
    case 'commitment': return <CommitmentEdit nav={nav} id={b ?? 'new'} />;
    case 'accounts': return <Accounts nav={nav} {...(b === 'transfer' ? { open: 'transfer' as const } : {})} />;
    case 'account': return <AccountDetail nav={nav} id={b ?? ''} />;
    case 'balance': return <BalanceCheck nav={nav} {...(b ? { id: b } : {})} />;
    case 'fund': return <Fund nav={nav} />;
    case 'alerts': return <Alerts nav={nav} />;
    case 'settings': return b ? <SettingsPage nav={nav} page={b} /> : <Settings nav={nav} />;
    case 'import': return <ImportWizard nav={nav} />;
    default: return <Home nav={nav} />;
  }
}

export function App(): ReactNode {
  useAppearance();
  return <div className="app"><Suspense fallback={<div className="loading">Opening…</div>}><Routes /></Suspense><NavHost /><ToastView /><FundDipView /></div>;
}
