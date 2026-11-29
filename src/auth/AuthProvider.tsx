import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabase';

interface AuthContextValue {
  session: Session | null;
  isLoading: boolean;
  isSigningIn: boolean;
  isSigningOut: boolean;
  error: string | null;
  isConfigured: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  expireSession: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readCallbackError(): string | null {
  const params = new URLSearchParams(window.location.search);
  const error = params.get('error_description') ?? params.get('error');
  return error ? `Google sign-in did not complete: ${error.replaceAll('+', ' ')}` : null;
}

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preserveExpirationNotice = useRef(false);
  const { client, error: configurationError } = getSupabaseClient();

  useEffect(() => {
    if (!client) {
      setError(readCallbackError() ?? configurationError ?? 'Supabase is not configured.');
      setIsLoading(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (_event === 'SIGNED_OUT' && preserveExpirationNotice.current) {
        preserveExpirationNotice.current = false;
        setError('Your session expired. Sign in again to continue.');
      } else {
        setError(null);
      }
      setIsLoading(false);
    });

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) throw sessionError;
      setSession(data.session);
      setError(readCallbackError());
      setIsLoading(false);
    }).catch((sessionError: unknown) => {
      if (!active) return;
      setSession(null);
      setError(sessionError instanceof Error ? `Could not restore your session: ${sessionError.message}` : 'Could not restore your session. Please try again.');
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client, configurationError]);

  const signInWithGoogle = useCallback(async () => {
    if (!client) {
      setError(configurationError ?? 'Supabase is not configured.');
      return;
    }
    setError(null);
    setIsSigningIn(true);
    try {
      const { error: signInError } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (signInError) setError(`Google sign-in failed: ${signInError.message}`);
    } catch (signInError) {
      setError(signInError instanceof Error ? `Google sign-in failed: ${signInError.message}` : 'Google sign-in failed. Please try again.');
    } finally {
      setIsSigningIn(false);
    }
  }, [client, configurationError]);

  const signOut = useCallback(async () => {
    if (!client) {
      setError(configurationError ?? 'Supabase is not configured.');
      return;
    }
    setError(null);
    setIsSigningOut(true);
    try {
      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) throw signOutError;
      setSession(null);
    } catch (signOutError) {
      setError(signOutError instanceof Error ? `Could not sign out: ${signOutError.message}` : 'Could not sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  }, [client, configurationError]);

  const expireSession = useCallback(async () => {
    preserveExpirationNotice.current = true;
    let signOutIssue: string | null = null;
    if (client) {
      try {
        const { error: localSignOutError } = await client.auth.signOut({ scope: 'local' });
        signOutIssue = localSignOutError?.message ?? null;
      } catch (localSignOutError) {
        signOutIssue = localSignOutError instanceof Error ? localSignOutError.message : 'Could not clear the expired session.';
      }
    }
    setSession(null);
    setError(signOutIssue
      ? 'Your session expired. Sign in again to continue. ' + signOutIssue
      : 'Your session expired. Sign in again to continue.');
  }, [client]);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    isLoading,
    isSigningIn,
    isSigningOut,
    error,
    isConfigured: Boolean(client),
    signInWithGoogle,
    signOut,
    expireSession,
    clearError: () => setError(null),
  }), [session, isLoading, isSigningIn, isSigningOut, error, client, signInWithGoogle, signOut, expireSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
