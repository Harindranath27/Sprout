import React from 'react';
import type { Transaction } from '../types/finance';
import { AnimatedCounter } from './AnimatedCounter';

interface ReflectionProps {
  todaySpending: number;
  transactionCount: number;
  todayTransactions?: Transaction[];
}

export const Reflection: React.FC<ReflectionProps> = ({
  todaySpending,
  transactionCount,
  todayTransactions = [],
}) => {
  const message = React.useMemo(() => {
    if (transactionCount === 0) {
      return {
        title: 'Today is a fresh page.',
        desc: "You haven't recorded anything today yet. That's okay—enjoy the calm of a fresh start 🌱",
      };
    }

    // Determine top category spent today
    const catMap: { [c: string]: number } = {};
    todayTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        catMap[t.category] = (catMap[t.category] || 0) + t.amount;
      });

    const topCategoryEntry = Object.entries(catMap).sort((a, b) => b[1] - a[1])[0];

    if (topCategoryEntry && topCategoryEntry[1] > 0.5 * todaySpending && todaySpending > 0) {
      return {
        title: `${topCategoryEntry[0]} was your main focus today.`,
        desc: `${topCategoryEntry[0]} accounted for the majority of your daily spending. Notice how it made you feel 🌱`,
      };
    }

    if (transactionCount === 1) {
      return {
        title: 'Your first moment captured.',
        desc: 'One conscious decision recorded today. Small moments of awareness make a lifelong difference.',
      };
    }

    if (transactionCount <= 3) {
      return {
        title: `${transactionCount} little moments recorded today.`,
        desc: 'You are building a clear, healthy picture of your everyday spending habits without pressure.',
      };
    }

    return {
      title: 'Your day, captured with clarity.',
      desc: 'Awareness is the best financial tool. Keep growing at your own pace 🌱',
    };
  }, [transactionCount, todaySpending, todayTransactions]);

  return (
    <div className="rounded-3xl bg-gradient-to-br from-[#FAF6ED] via-[#F4F1E6] to-[#EAF2E4] border border-[#E3DEC9] p-6 sm:p-7 shadow-xs animate-fade-in">
      <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
        <div className="w-12 h-12 rounded-2xl bg-sprout-soft-green/80 flex items-center justify-center text-2xl flex-shrink-0 shadow-2xs animate-sprout-grow">
          🌱
        </div>
        <div className="flex-1">
          <span className="text-[10px] font-bold uppercase tracking-widest text-sprout-primary bg-sprout-soft-green/60 px-2.5 py-0.5 rounded-full inline-block mb-1">
            Daily Reflection
          </span>
          <h4 className="font-serif text-lg sm:text-xl font-bold text-sprout-text">
            {message.title}{' '}
            {transactionCount > 0 && (
              <span className="text-sprout-primary">
                (<AnimatedCounter value={todaySpending} prefix="₹" /> spent)
              </span>
            )}
          </h4>
          <p className="text-xs text-sprout-muted mt-1 leading-relaxed">
            {message.desc}
          </p>
        </div>
      </div>
    </div>
  );
};
