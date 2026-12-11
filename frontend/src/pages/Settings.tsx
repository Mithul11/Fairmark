import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';
import { getTheme, setTheme, THEMES } from '../lib/theme';

export function Settings() {
  const { t } = usePrefs();
  const { user, signOut } = useAuth();
  const [theme, choose] = useState(getTheme);
  return (
    <div className="flex flex-col gap-8">
      <h1><RevealText text={t('setTitle')} /></h1>
      <fieldset>
        <legend className="mb-2 text-xl font-semibold">{t('setTheme')}</legend>
        <div className="flex flex-wrap gap-5">
          {THEMES.map((name) => (
            <label key={name} className="flex items-center gap-2">
              <input type="radio" name="theme" className="h-4 w-4 accent-stamp" checked={theme === name}
                onChange={() => { setTheme(name); choose(name); }} />
              {t(`theme_${name}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <section className="flex flex-col items-start gap-3">
        <h2>{t('setAccount')}</h2>
        <p>{user?.name}, {user?.email}</p>
        <button className="btn-quiet" onClick={signOut}>{t('signOut')}</button>
      </section>
      <section className="flex flex-col items-start gap-3">
        <h2>{t('setDelete')}</h2>
        <p>{t('setDeleteHint')}</p>
        {/* No endpoint until R0. aria-disabled, not disabled, so the keyboard can still reach the tooltip. */}
        <span className="group relative">
          <button type="button" aria-disabled="true" aria-describedby="delete-tip"
            className="cursor-not-allowed rounded-md border border-dashed border-soft px-3 py-1.5 font-medium text-soft">
            {t('setDelete')}
          </button>
          <span id="delete-tip" role="tooltip"
            className="invisible absolute left-0 top-full z-10 mt-2 whitespace-nowrap rounded bg-ink px-3 py-1.5 text-sm text-ledger group-focus-within:visible group-hover:visible">
            {t('setDeleteSoon')}
          </span>
        </span>
      </section>
    </div>
  );
}
