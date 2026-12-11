import { lazy, type ReactNode } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorState } from './components/ErrorState';
import { RevealText } from './components/RollText';
import { useAuth } from './lib/auth';
import { usePrefs } from './lib/prefs';
import { Ask } from './pages/Ask';
import { CaseDetail } from './pages/CaseDetail';
import { Cases } from './pages/Cases';
import { Knowledge } from './pages/Knowledge';
import { Letters } from './pages/Letters';
import { Login } from './pages/Login';
import { Quality } from './pages/Quality';
import { Settings } from './pages/Settings';

// The chart library is large, so only these two pages load it.
const Runs = lazy(() => import('./pages/Runs').then((m) => ({ default: m.Runs })));
const RunDetail = lazy(() => import('./pages/Runs').then((m) => ({ default: m.RunDetail })));

function NotFound() {
  const { t } = usePrefs();
  return (
    <>
      <h1><RevealText text={t('notFound')} /></h1>
      <Link className="text-stamp underline" to="/">{t('goHome')}</Link>
    </>
  );
}

const guard = (page: ReactNode) => <ErrorBoundary>{page}</ErrorBoundary>;

export function App() {
  const { t } = usePrefs();
  const { user, state, restore } = useAuth();
  if (state === 'loading') return <p className="p-6" role="status">{t('loading')}</p>;
  if (state === 'error') return <div className="p-6"><ErrorState message={t('errNetwork')} onRetry={restore} /></div>;
  if (!user) return <ErrorBoundary><Login /></ErrorBoundary>;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={guard(<Ask />)} />
        <Route path="cases" element={guard(<Cases />)} />
        <Route path="cases/:id" element={guard(<CaseDetail />)} />
        <Route path="letters" element={guard(<Letters />)} />
        <Route path="settings" element={guard(<Settings />)} />
        {/* Hides the pages only. The backend must check the admin role itself. */}
        {user.role === 'admin' && (
          <>
            <Route path="knowledge" element={guard(<Knowledge />)} />
            <Route path="quality" element={guard(<Quality />)} />
            <Route path="runs" element={guard(<Runs />)} />
            <Route path="runs/:id" element={guard(<RunDetail />)} />
          </>
        )}
        <Route path="*" element={guard(<NotFound />)} />
      </Route>
    </Routes>
  );
}
