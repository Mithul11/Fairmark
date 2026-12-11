import { Activity, FileText, FolderOpen, Gauge, Library, Menu, MessageCircleQuestion, Settings, X } from 'lucide-react';
import { Suspense, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { USE_MOCKS } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Logo } from './Brand';
import { RollText } from './RollText';
import { usePrefs, type StringKey } from '../lib/prefs';

const MAIN = [
  { to: '/', key: 'navAsk', icon: MessageCircleQuestion },
  { to: '/cases', key: 'navCases', icon: FolderOpen },
  { to: '/letters', key: 'navDocs', icon: FileText },
  { to: '/settings', key: 'navSettings', icon: Settings },
] satisfies { to: string; key: StringKey; icon: unknown }[];
const ADMIN = [
  { to: '/knowledge', key: 'navKb', icon: Library },
  { to: '/quality', key: 'navQuality', icon: Gauge },
  { to: '/runs', key: 'navRuns', icon: Activity },
] satisfies { to: string; key: StringKey; icon: unknown }[];

export function MockBanner() {
  const { t } = usePrefs();
  return USE_MOCKS ? (
    <p className="bg-due px-4 py-1.5 text-center text-sm font-medium text-onfill">{t('mockBanner')}</p>
  ) : null;
}

function Nav() {
  const { t } = usePrefs();
  const { user } = useAuth();
  const items = user?.role === 'admin' ? [...MAIN, ...ADMIN] : MAIN;
  return (
    <nav aria-label={t('navMain')} className="flex flex-col gap-1">
      {items.map(({ to, key, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'}
          className={({ isActive }) =>
            `flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 font-medium ${isActive ? 'bg-ink text-onfill' : 'hover:bg-ink/5'}`}>
          <Icon size={18} aria-hidden /><RollText text={t(key)} />
        </NavLink>
      ))}
    </nav>
  );
}

function Account() {
  const { t } = usePrefs();
  const { user, signOut } = useAuth();
  return (
    <div className="mt-auto flex flex-col items-start gap-2">
      <p className="max-w-full truncate text-sm text-soft">{user?.name}</p>
      <button className="btn-quiet" onClick={signOut}>{t('signOut')}</button>
    </div>
  );
}

/** Below 768px. A native modal dialog, so Escape, the focus trap and returning focus are built in. */
function MobileMenu() {
  const { t } = usePrefs();
  const { key } = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => dialog.current?.close(), [key]); // key changes on every navigation, even to the same page
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px)');
    const close = () => dialog.current?.close(); // a hidden modal would still block the page
    wide.addEventListener('change', close);
    const el = dialog.current;
    // A tap on the backdrop reports the dialog itself as its target.
    const onClick = (e: MouseEvent) => { if (e.target === el) close(); };
    el?.addEventListener('click', onClick);
    return () => {
      wide.removeEventListener('change', close);
      el?.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <header className="flex items-center justify-between border-b border-line p-4 md:hidden">
      <Logo />
      <button className="btn-quiet p-2" aria-label={t('menuOpen')} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        <Menu size={22} aria-hidden />
      </button>
      <dialog ref={dialog} aria-label={t('navMain')} className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-ledger p-0 text-ink">
        <div className="flex min-h-full flex-col gap-4 p-4">
          <button className="btn-quiet self-end p-2" aria-label={t('menuClose')} onClick={() => dialog.current?.close()}>
            <X size={22} aria-hidden />
          </button>
          <Nav />
          <Account />
        </div>
      </dialog>
    </header>
  );
}

export function Layout() {
  const { t } = usePrefs();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:bg-paper focus:p-3">{t('skip')}</a>
      <MockBanner />
      <MobileMenu />
      <div className="flex flex-1">
        <header className="sticky top-0 hidden h-[calc(100vh-2.25rem)] w-60 shrink-0 flex-col gap-7 overflow-y-auto border-r border-line p-6 md:flex">
          <Logo />
          <Nav />
          <Account />
        </header>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 md:p-10">
          <div className="mx-auto max-w-4xl">
            <Suspense fallback={<p role="status">{t('loading')}</p>}><Outlet /></Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
