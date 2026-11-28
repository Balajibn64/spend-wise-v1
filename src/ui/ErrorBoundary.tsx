import { Component, type ErrorInfo, type ReactNode } from 'react';
import { log } from '../data/logger';

/** Catches an unexpected crash and shows a calm message instead of a blank screen. Saved data is not touched. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  override componentDidCatch(error: Error, info: ErrorInfo): void {
    log.error('ui', error);
    log.debug('ui', info.componentStack?.split('\n')[1]?.trim() ?? '');
  }
  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app"><div className="scr" style={{ paddingTop: 80, textAlign: 'center' }}>
        <div className="title-lg">Something went wrong</div>
        <div className="sec-text" style={{ margin: '10px auto 20px', maxWidth: '30ch' }}>Your saved data is safe. Reload the app to carry on.</div>
        <button type="button" className="btn primary" onClick={() => window.location.reload()}>Reload</button>
      </div></div>
    );
  }
}
