import React from 'react';
import { motion } from 'motion/react';
import { getGreeting } from '../utils/formatters';
import { NatureIllustrationHero } from './BrandLogo';
import { CalendarDays, Sprout } from 'lucide-react';

interface TodayHeroProps {
  transactionCount: number;
  todaySpending: number;
}

export const TodayHero: React.FC<TodayHeroProps> = ({
  transactionCount,
  todaySpending,
}) => {
  const { greeting } = getGreeting();

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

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
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative min-h-[220px] sm:min-h-[240px] rounded-3xl bg-gradient-to-r from-[#FAF6ED] via-[#F4F1E6] to-[#EBF3E5] border border-[#E3DEC9] p-6 sm:p-8 overflow-hidden shadow-xs flex items-center"
    >
      {/* Decorative landscape artwork with living ambient motion */}
      <div className="absolute right-0 top-0 bottom-0 w-[52%] max-w-[620px] opacity-75 pointer-events-none hidden md:block">
        <NatureIllustrationHero className="w-full h-full" />
      </div>

      <div className="relative z-10 max-w-lg">
        {/* Date Tag */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sprout-soft-green/80 text-sprout-primary text-xs font-semibold mb-3 border border-sprout-soft-green"
        >
          <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{todayFormatted}</span>
        </motion.div>

        {/* Greeting with Serif headline typography */}
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.15 }}
          className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-sprout-text flex items-center gap-2"
        >
          {greeting},
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="font-serif text-xl sm:text-2xl text-sprout-primary font-medium mt-1 flex items-center gap-2"
        >
          <span>Let's make today count</span>
          <Sprout className="w-5 h-5 text-sprout-muted-green" aria-hidden="true" />
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.25 }}
          className="text-xs sm:text-sm text-sprout-muted mt-2.5 max-w-md leading-relaxed"
        >
          {contextualSubtitle}
        </motion.p>
      </div>
    </motion.div>
  );
};
