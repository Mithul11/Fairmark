import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { TokenPair, User } from '../types';
import { api, session } from './api';

interface Auth {
  user: User | null;
  state: 'loading' | 'ready' | 'error';
  start: (tokens: TokenPair) => Promise<void>;
  signOut: () => void;
  restore: () => void;
}
const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<Auth['state']>('loading');

  const signOut = useCallback(() => {
    session.clear();
    queryClient.clear(); // never show one person's data to the next
    setUser(null);
  }, [queryClient]);

  const load = useCallback(() => {
    session
      .renew()
      .then(async (ok) => {
        if (ok) setUser(await api.me());
        setState('ready');
      })
      .catch(() => setState('error'));
  }, []);
  const restore = useCallback(() => {
    setState('loading');
    load();
  }, [load]);

  useEffect(() => {
    session.onSignedOut(signOut);
    load(); // state already starts as 'loading'
  }, [signOut, load]);

  const value = useMemo<Auth>(
    () => ({
      user,
      state,
      signOut,
      restore,
      async start(tokens) {
        session.set(tokens);
        setUser(await api.me());
      },
    }),
    [user, state, signOut, restore],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('AuthProvider is missing');
  return v;
}
