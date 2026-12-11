import { useState, type FormEvent } from 'react';
import { DaySeal, Logo } from '../components/Brand';
import { MockBanner } from '../components/Layout';
import { ErrorState } from '../components/ErrorState';
import { Field } from '../components/ui';
import { api, USE_MOCKS } from '../lib/api';
import { useAuth } from '../lib/auth';
import { RevealText } from '../components/RollText';
import { usePrefs } from '../lib/prefs';

export function Login() {
  const { t } = usePrefs();
  const { start } = useAuth();
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email'));
    const password = String(f.get('password'));
    setBusy(true);
    setError(null);
    try {
      await start(registering
        ? await api.register({ email, password, name: String(f.get('name')) })
        : await api.login({ email, password }));
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const action = t(registering ? 'createAccount' : 'signIn');
  return (
    <div className="flex min-h-screen flex-col">
      <MockBanner />
      <main className="flex flex-1 flex-col lg:flex-row">
        <div className="relative isolate h-[31rem] overflow-hidden bg-stamp-wash p-6 lg:h-auto lg:flex-[3] lg:p-12">
          <Logo large />
          <h1 className="mt-6 max-w-lg lg:mt-10 lg:text-5xl"><RevealText text={t('tagline')} /></h1>
          <p className="mt-3">{t('sealHint')}</p>
          <DaySeal className="absolute left-1/2 top-64 w-[max(26rem,100%)] -translate-x-1/2 lg:top-[23rem] lg:w-[min(94%,85vh)]" />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 p-6 lg:mx-0 lg:max-w-none lg:flex-[2] lg:p-12">
        <form onSubmit={submit} className="flex flex-col gap-4">
          {registering && (
            <Field label={t('name')}><input className="field" name="name" autoComplete="name" required maxLength={80} /></Field>
          )}
          <Field label={t('email')}><input className="field" name="email" type="email" autoComplete="email" required /></Field>
          <Field label={t('password')} hint={registering ? t('passwordHint') : undefined}>
            <input className="field" name="password" type="password" required minLength={registering ? 8 : undefined}
              autoComplete={registering ? 'new-password' : 'current-password'} />
          </Field>
          {USE_MOCKS && <p className="text-sm text-soft">{t('mockLogin')}</p>}
          {error != null && <ErrorState error={error} />}
          <button className="btn" disabled={busy}>{busy ? t('loading') : action}</button>
        </form>
        <div>
          <button className="text-stamp underline" onClick={() => { setRegistering(!registering); setError(null); }}>
            {t(registering ? 'toLogin' : 'toRegister')}
          </button>
        </div>
        </div>
      </main>
    </div>
  );
}
