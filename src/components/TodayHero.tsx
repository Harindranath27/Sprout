import React from 'react';
import { getGreeting } from '../utils/formatters';
import { NatureIllustrationHero } from './BrandLogo';

interface TodayHeroProps {
  transactionCount: number;
  todaySpending: number;
}

export const TodayHero: React.FC<TodayHeroProps> = ({
  transactionCount,
  todaySpending,
}) => {
  const { greeting, icon } = getGreeting();

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  // Dynamic context message based on real activity
  const contextualSubtitle = React.useMemo(() => {
    if (transactionCount === 0) {
      return "Your day is a fresh page. Capture any small spend whenever you're ready.";
    }
    if (transactionCount === 1) {
      return "One moment captured today. Building mindful awareness, one step at a time.";
    }
    return `${transactionCount} moments recorded today (₹${todaySpending.toLocaleString('en-IN')}). Your day, beautifully captured.`;
  }, [transactionCount, todaySpending]);

  return (
    <div className="relative rounded-3xl bg-gradient-to-r from-[#FAF6ED] via-[#F4F1E6] to-[#EBF3E5] border border-[#E3DEC9] p-6 sm:p-8 overflow-hidden shadow-xs animate-fade-in">
      {/* Decorative landscape artwork with gentle floating animation */}
      <div className="absolute right-0 top-0 bottom-0 w-64 sm:w-80 opacity-75 pointer-events-none hidden md:block animate-float-gentle">
        <NatureIllustrationHero className="w-full h-full object-cover" />
      </div>

      <div className="relative z-10 max-w-lg">
        {/* Date Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sprout-soft-green/80 text-sprout-primary text-xs font-semibold mb-3 border border-sprout-soft-green">
          <span>📅</span>
          <span>{todayFormatted}</span>
        </div>

        {/* Greeting with Serif headline typography */}
        <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-sprout-text flex items-center gap-2">
          {greeting},
        </h1>
        <p className="font-serif text-xl sm:text-2xl text-sprout-primary font-medium mt-1">
          Let's make today count {icon}
        </p>

        <p className="text-xs sm:text-sm text-sprout-muted mt-2.5 max-w-md leading-relaxed">
          {contextualSubtitle}
        </p>
      </div>
    </div>
  );
};
