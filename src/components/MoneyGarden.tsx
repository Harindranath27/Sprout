import React, { useState } from 'react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { BotanicalGardenSVG } from './BotanicalGardenSVG';
import type { Transaction } from '../types/finance';
import { Sprout, Heart, Sparkles, ChevronRight, Check } from 'lucide-react';

interface MoneyGardenProps {
  transactions: Transaction[];
}

export const MoneyGarden: React.FC<MoneyGardenProps> = ({ transactions }) => {
  const [showJourneyModal, setShowJourneyModal] = useState(false);
  useModalScrollLock(showJourneyModal);
  const [isHovered, setIsHovered] = useState(false);
  const [showMilestoneConfetti, setShowMilestoneConfetti] = useState(false);

  // Compute unique active tracking days
  const activeDaysSet = new Set(transactions.map((t) => t.date));
  const daysTracked = activeDaysSet.size;

  // Garden level based on awareness & tracking consistency
  const level =
    daysTracked >= 10 ? 4 : daysTracked >= 5 ? 3 : daysTracked >= 2 ? 2 : 1;

  const stageTitles = [
    '',
    'First Sprout',
    'Growing Sapling',
    'Flourishing Foliage',
    'Abundant Garden Tree',
  ];

  const stageDescriptions = [
    '',
    'You planted the seeds of financial clarity. Every transaction nurtures root growth.',
    'Your daily ritual is strengthening. Healthy money habits begin taking shape.',
    'Beautiful consistency! Awareness blossoms naturally as you record your days.',
    'A deeply rooted ritual. You navigate your personal money with ease, calm, and purpose.',
  ];

  const milestones = [
    { stage: 1, title: 'First Sprout', requiredDays: 1, desc: 'Planting your first seed of awareness' },
    { stage: 2, title: 'Growing Sapling', requiredDays: 2, desc: 'Forming a daily check-in habit' },
    { stage: 3, title: 'Flourishing Foliage', requiredDays: 5, desc: 'Consistent tracking across the week' },
    { stage: 4, title: 'Abundant Garden', requiredDays: 10, desc: 'Effortless, natural relationship with money' },
  ];

  const triggerCelebrate = () => {
    setShowMilestoneConfetti(true);
    setTimeout(() => setShowMilestoneConfetti(false), 2400);
  };

  return (
    <>
      <div
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="bg-sprout-surface rounded-3xl p-6 sm:p-7 border border-[#E3DEC9] shadow-sm relative overflow-hidden transition-all duration-300 hover:shadow-md"
      >
        {/* Decorative background glow */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-sprout-soft-green/35 rounded-full blur-2xl pointer-events-none" />

        {/* Milestone Celebration Toast / Particles */}
        {showMilestoneConfetti && (
          <div className="absolute inset-0 z-20 bg-sprout-primary/10 backdrop-blur-2xs flex items-center justify-center animate-fade-in pointer-events-none">
            <div className="p-4 rounded-2xl bg-[#26382C] text-white text-xs font-bold shadow-xl flex items-center gap-2 animate-sprout-grow">
              <Sparkles className="w-4 h-4 text-sprout-gold" />
              <span>Garden Nourished! +1 Awareness Moment 🌱</span>
            </div>
          </div>
        )}

        <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
          {/* Left: Interactive Garden Plant Artwork */}
          <div
            onClick={() => {
              triggerCelebrate();
              setShowJourneyModal(true);
            }}
            className="w-48 sm:w-56 flex-shrink-0 flex items-center justify-center bg-gradient-to-b from-[#FAF6ED] to-[#EEF5EB] rounded-3xl p-3 border border-sprout-soft-green/60 shadow-2xs cursor-pointer group relative"
            title="Click to nourish & view your Money Garden Journey"
          >
            <BotanicalGardenSVG
              level={level}
              daysTracked={daysTracked}
              isHovered={isHovered}
              className="w-full h-auto"
            />
            <div className="absolute bottom-2 text-[10px] font-semibold text-sprout-primary/70 opacity-0 group-hover:opacity-100 transition-opacity">
              Tap to view journey
            </div>
          </div>

          {/* Right: Garden Level & Insight */}
          <div className="flex-1 space-y-3 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-sprout-primary bg-sprout-soft-green px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                <Sprout className="w-3 h-3" />
                <span>Money Garden · Stage {level}</span>
              </span>
              <span className="text-xs font-semibold text-sprout-muted">
                {daysTracked} active day{daysTracked === 1 ? '' : 's'} tracked
              </span>
            </div>

            <h3 className="font-serif text-xl sm:text-2xl font-bold text-sprout-text">
              {stageTitles[level]}
            </h3>

            <p className="text-xs sm:text-sm text-sprout-muted leading-relaxed max-w-md">
              {stageDescriptions[level]}
            </p>

            {/* Growth Milestones Progress */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs text-sprout-muted font-medium">
                <span>Next Growth Milestone</span>
                <span>
                  {daysTracked >= 10
                    ? 'Fully matured garden 🌱'
                    : `${daysTracked} / ${level === 1 ? 2 : level === 2 ? 5 : 10} days`}
                </span>
              </div>
              <div className="h-2.5 w-full bg-[#EAE5D8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sprout-primary to-[#669164] rounded-full transition-all duration-700"
                  style={{
                    width: `${
                      level === 4
                        ? 100
                        : level === 3
                        ? ((daysTracked - 5) / 5) * 100
                        : level === 2
                        ? ((daysTracked - 2) / 3) * 100
                        : (daysTracked / 2) * 100
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5 text-[11px] text-sprout-muted">
                <Heart className="w-3.5 h-3.5 text-sprout-coral flex-shrink-0" />
                <span>Every recorded day nurtures awareness, never punishing quiet days.</span>
              </div>

              <button
                onClick={() => setShowJourneyModal(true)}
                className="text-xs font-bold text-sprout-primary hover:text-sprout-primary-hover flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>Milestone Journey</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Garden Journey Modal */}
      {showJourneyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overscroll-none">
          <div
            className="fixed inset-0 bg-[#26382C]/40 backdrop-blur-xs"
            onClick={() => setShowJourneyModal(false)}
          />
          <div role="dialog" aria-modal="true" aria-labelledby="garden-modal-title" className="sprout-modal-panel relative w-full max-w-lg rounded-3xl border border-[#E3DEC9] bg-sprout-surface p-5 sm:p-8 shadow-2xl z-10 animate-slide-up space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#EAE5D8]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sprout-soft-green flex items-center justify-center text-sprout-primary">
                  <Sprout className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="garden-modal-title" className="font-serif text-xl font-bold text-sprout-text">
                    Money Garden Progression
                  </h3>
                  <p className="text-xs text-sprout-muted">
                    Grown through daily awareness & mindfulness
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowJourneyModal(false)}
                aria-label="Close milestone journey"
                className="p-2 rounded-xl text-sprout-muted hover:text-sprout-text"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              {milestones.map((m) => {
                const isUnlocked = daysTracked >= m.requiredDays;
                return (
                  <div
                    key={m.stage}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      isUnlocked
                        ? 'bg-[#FAF6ED] border-sprout-soft-green text-sprout-text'
                        : 'bg-gray-50/60 border-gray-200 text-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${
                          isUnlocked ? 'bg-sprout-primary text-white' : 'bg-gray-200 text-gray-500'
                        }`}
                      >
                        {isUnlocked ? <Check className="w-4 h-4" /> : m.stage}
                      </div>
                      <div>
                        <p className="font-bold text-xs sm:text-sm">
                          Stage {m.stage} · {m.title}
                        </p>
                        <p className="text-[11px] text-sprout-muted">{m.desc}</p>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                        isUnlocked
                          ? 'bg-sprout-soft-green text-sprout-primary'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {m.requiredDays} day{m.requiredDays === 1 ? '' : 's'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 rounded-2xl bg-sprout-soft-green/30 border border-sprout-soft-green text-xs text-sprout-text flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sprout-gold flex-shrink-0" />
              <span>
                "Growth is not about wealth; it is about paying conscious attention to your everyday flow."
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
