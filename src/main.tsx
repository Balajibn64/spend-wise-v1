import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { db } from './data/db';
import { log } from './data/logger';
import { Repository } from './data/repository';
import { App } from './ui/App';
import { AppProvider } from './ui/app-context';
import { ErrorBoundary } from './ui/ErrorBoundary';
import './ui/styles.css';

window.addEventListener('error', (e) => log.error('window', e.error ?? new Error(e.message)));
window.addEventListener('unhandledrejection', (e) => log.error('promise', e.reason));

// Ask the browser not to clear the data when storage runs low. Fine if it refuses; backups cover that.
void navigator.storage?.persist?.().catch(() => undefined);
registerSW({ immediate: true });

const repo = new Repository(db);
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <AppProvider repo={repo}><App /></AppProvider>
    </ErrorBoundary>
  </StrictMode>,
);
