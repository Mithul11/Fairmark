import { Component, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { usePrefs } from '../lib/prefs';
import { ErrorState } from './ErrorState';

function Fallback({ onRetry }: { onRetry: () => void }) {
  const { t } = usePrefs();
  return <ErrorState message={t('errPage')} onRetry={onRetry} />;
}

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  retry = () => {
    // React remembers a page file that failed to download, so only a reload can fetch it again.
    if (/dynamically imported module|importing a module/i.test(this.state.error?.message ?? '')) window.location.reload();
    else this.setState({ error: null });
  };

  render() {
    return this.state.error ? <Fallback onRetry={this.retry} /> : this.props.children;
  }
}

/** Catches a crash in one page. Moving to another page clears it. */
export function ErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary key={pathname}>{children}</Boundary>;
}
