import React from 'react';
import { AlertCircle, LoaderCircle, ShieldCheck, Sprout } from 'lucide-react';
import { useAuth } from './AuthProvider';
import App from '../App';

const cardClass = 'w-full max-w-md rounded-[2rem] border border-[#E3DEC9] bg-sprout-surface p-7 shadow-[0_24px_70px_rgba(38,56,44,0.10)] sm:p-9';

const ErrorMessage: React.FC<{ message: string }> = ({ message }) => (
  <div role="alert" className="flex gap-2.5 rounded-2xl border border-[#F0CDC5] bg-sprout-coral-light px-4 py-3 text-sm leading-relaxed text-[#814C42]">
    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{message}</span>
  </div>
);

export const AuthGate: React.FC = () => {
  const { session, isLoading, isSigningIn, error, isConfigured, signInWithGoogle } = useAuth();

  if (isLoading) {
    return (
      <main className="nature-grain flex min-h-screen items-center justify-center p-5">
        <div className={`${cardClass} flex flex-col items-center gap-4 text-center`} role="status" aria-live="polite">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-sprout-soft-green text-sprout-primary"><LoaderCircle className="h-6 w-6 animate-spin" /></span>
          <p className="text-sm font-semibold text-sprout-muted">Restoring your secure session…</p>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="nature-grain flex min-h-screen items-center justify-center px-4 py-10">
        <section className={`${cardClass} animate-slide-up space-y-7`} aria-labelledby="login-title">
          <div className="space-y-4 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-[1.4rem] bg-sprout-soft-green text-sprout-primary shadow-sm"><Sprout className="h-8 w-8" strokeWidth={1.8} /></div>
            <div className="space-y-2">
              <p className="font-serif text-4xl font-semibold tracking-tight text-sprout-text">Sprout</p>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sprout-primary">Grow better money habits</p>
            </div>
            <div className="space-y-1 pt-2">
              <h1 id="login-title" className="font-serif text-2xl font-semibold text-sprout-text">Welcome back</h1>
              <p className="text-sm leading-relaxed text-sprout-muted">Sign in securely with Google to continue to your personal Sprout account.</p>
            </div>
          </div>

          {error && <ErrorMessage message={error} />}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={!isConfigured || isSigningIn}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-sprout-primary px-5 py-4 text-sm font-bold text-white shadow-[0_10px_24px_rgba(69,107,67,0.20)] transition hover:bg-sprout-primary-hover focus:outline-none focus:ring-4 focus:ring-sprout-soft-green disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSigningIn ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <GoogleMark />}
            <span>{isSigningIn ? 'Connecting to Google…' : 'Continue with Google'}</span>
          </button>

          <p className="flex items-center justify-center gap-2 text-center text-xs text-sprout-muted"><ShieldCheck className="h-4 w-4 text-sprout-primary" /> Your sign-in is protected by Supabase and Google.</p>
        </section>
      </main>
    );
  }

  return <App key={session.user.id} />;
};

const GoogleMark: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 rounded-full bg-white p-1">
    <path fill="#4285F4" d="M43.6 24.5c0-1.5-.1-2.6-.4-3.8H24v7.1h11.2c-.2 1.8-1.5 4.4-4.2 6.2l-.1.2 6.1 4.7.4.1c3.9-3.6 6.2-8.8 6.2-14.5Z" />
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.4-5l-6.4-5c-1.7 1.2-4 2-7 2-5.3 0-9.8-3.6-11.4-8.5l-.2.1-6.4 5-.1.2C9.2 39.4 16 44 24 44Z" />
    <path fill="#FBBC05" d="M12.6 27.5a12.4 12.4 0 0 1 0-7l-.1-.2-6.5-5-.2.1a20 20 0 0 0 0 17.2l6.8-5.1Z" />
    <path fill="#EA4335" d="M24 12c3.8 0 6.3 1.6 7.7 3l5.7-5.5C34.1 6.3 29.5 4 24 4 16 4 9.2 8.6 5.8 15.4l6.8 5.1C14.2 15.6 18.7 12 24 12Z" />
  </svg>
);
