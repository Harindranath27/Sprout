import React, { useState } from 'react';
import { SproutBrandLockup } from './BrandLogo';
import { Sparkles, ArrowRight, Wallet, AlertCircle, LoaderCircle } from 'lucide-react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: (customStartingBalance?: number) => Promise<void>;
  onSkip: () => Promise<void>;
  currentInitialBalance: number;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onComplete,
  onSkip,
  currentInitialBalance,
}) => {
  useModalScrollLock(isOpen);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [startingBalanceInput, setStartingBalanceInput] = useState<string>(
    currentInitialBalance > 0 ? currentInitialBalance.toString() : ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!isOpen) return null;

  const runSave = async (action: () => Promise<void>) => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await action();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save your setup. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinish = () => {
    const parsed = parseFloat(startingBalanceInput);
    void runSave(() => !isNaN(parsed) && parsed >= 0 ? onComplete(parsed) : onComplete());
  };

  const handleSkip = () => { void runSave(onSkip); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#26382C]/50 backdrop-blur-xs transition-opacity duration-300"
        onClick={() => { if (!isSaving) handleSkip(); }}
      />

      {/* Modal Card */}
      <div role="dialog" aria-modal="true" aria-labelledby="onboarding-modal-title" className="sprout-modal-panel relative w-full max-w-lg rounded-3xl border border-[#E3DEC9] bg-sprout-surface p-5 sm:p-8 shadow-2xl z-10 animate-slide-up space-y-6">
        <h1 id="onboarding-modal-title" className="sr-only">Welcome to Sprout</h1>
        {saveError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{saveError}</div>}
        {/* Top skip & progress */}
        <div className="flex items-center justify-between pb-3 border-b border-[#EAE5D8]">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  step === s
                    ? 'w-6 bg-sprout-primary'
                    : step > s
                    ? 'w-3 bg-sprout-soft-green'
                    : 'w-3 bg-[#EAE5D8]'
                }`}
              />
            ))}
            <span className="text-[11px] font-bold text-sprout-muted ml-2">
              Step {step} of 3
            </span>
          </div>

          <button
            onClick={handleSkip}
            disabled={isSaving}
            className="text-xs font-bold text-sprout-muted hover:text-sprout-text transition-colors cursor-pointer disabled:opacity-50"
          >
            Skip for now
          </button>
        </div>

        {/* STEP 1: WELCOME & PHILOSOPHY */}
        {step === 1 && (
          <div className="space-y-4 text-center animate-fade-in py-2">
            <div className="flex justify-center">
              <SproutBrandLockup className="mx-auto max-w-[min(100%,360px)]" />
            </div>

            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-sprout-primary bg-sprout-soft-green px-3 py-1 rounded-full inline-block">
                Welcome to Sprout
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-sprout-text">
                Welcome to Sprout
              </h3>
              <p className="text-xs sm:text-sm text-sprout-muted leading-relaxed max-w-sm mx-auto">
                "Know your money. Grow at your own pace." Sprout is a mindful companion designed to make managing money calm, visual, and guilt-free.
              </p>
            </div>

            <div className="pt-4">
              <button
                onClick={() => setStep(2)}
                className="w-full py-3.5 px-6 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white font-bold text-sm shadow-sm shadow-sprout-primary/20 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Let's begin</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: STARTING FUNDS */}
        {step === 2 && (
          <div className="space-y-4 animate-fade-in py-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-sprout-soft-green text-sprout-primary flex items-center justify-center flex-shrink-0">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-xl font-bold text-sprout-text">
                  Current Available Money
                </h3>
                <p className="text-xs text-sprout-muted">
                  How much cash or account balance is ready today?
                </p>
              </div>
            </div>

            <p className="text-xs text-sprout-muted leading-relaxed">
              This sets your base baseline. As you log everyday coffee, rides, and income, your available balance updates automatically. You can edit this anytime.
            </p>

            <div className="relative rounded-2xl border border-[#DED8C7] bg-white overflow-hidden focus-within:border-sprout-primary focus-within:ring-2 focus-within:ring-sprout-primary/20 transition-all p-3 shadow-2xs">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-sprout-muted mb-1">
                Starting Baseline (₹)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-sprout-text/60">₹</span>
                <input
                  type="number"
                  value={startingBalanceInput}
                  onChange={(e) => setStartingBalanceInput(e.target.value)}
                  placeholder="0"
                  className="w-full text-2xl font-extrabold text-sprout-text focus:outline-none"
                  autoFocus
                />
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={() => setStep(1)}
                className="py-3 px-4 rounded-xl border border-[#DED8C7] text-xs font-bold text-sprout-muted hover:text-sprout-text transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => setStep(3)}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white font-bold text-sm shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: THE 4 PILLARS */}
        {step === 3 && (
          <div className="space-y-4 animate-fade-in py-2">
            <div>
              <h3 className="font-serif text-xl font-bold text-sprout-text">
                Your Mindful Toolkit 🌿
              </h3>
              <p className="text-xs text-sprout-muted mt-0.5">
                Here's how Sprout makes daily money tracking effortless:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#FAF6ED] border border-[#E3DEC9] space-y-1">
                <span className="text-base">📅</span>
                <p className="font-bold text-sprout-text">Today</p>
                <p className="text-[11px] text-sprout-muted leading-tight">
                  Your daily spending journal & money available card.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF6ED] border border-[#E3DEC9] space-y-1">
                <span className="text-base">📖</span>
                <p className="font-bold text-sprout-text">Journal</p>
                <p className="text-[11px] text-sprout-muted leading-tight">
                  Historical timeline, search & activity calendar heatmap.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF6ED] border border-[#E3DEC9] space-y-1">
                <span className="text-base">🌱</span>
                <p className="font-bold text-sprout-text">Money Garden</p>
                <p className="text-[11px] text-sprout-muted leading-tight">
                  Evolves through awareness & daily check-in consistency.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF6ED] border border-[#E3DEC9] space-y-1">
                <span className="text-base">🛡️</span>
                <p className="font-bold text-sprout-text">Data Safety</p>
                <p className="text-[11px] text-sprout-muted leading-tight">
                  Saved privately to your Sprout account and available when you sign in.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={handleFinish}
                className="w-full py-4 px-6 rounded-2xl bg-sprout-primary hover:bg-sprout-primary-hover text-white font-bold text-sm shadow-md shadow-sprout-primary/20 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{isSaving ? 'Saving your setup…' : 'Enter Your Sprout Companion'}</span>
                {isSaving ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-sprout-yellow" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
