import React from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';

export type DateRangePreset = 'today' | 'week' | 'month' | 'all';

interface DateRangeSelectorProps {
  preset: DateRangePreset;
  onPresetChange: (preset: DateRangePreset) => void;
  currentPeriodLabel: string;
  onNavigatePrevious: () => void;
  onNavigateNext: () => void;
  canNavigateNext: boolean;
}

export const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({
  preset,
  onPresetChange,
  currentPeriodLabel,
  onNavigatePrevious,
  onNavigateNext,
  canNavigateNext,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-sprout-surface rounded-3xl p-3.5 sm:px-5 sm:py-3 border border-[#E3DEC9] shadow-xs">
      {/* Preset Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
        {(
          [
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'all', label: 'All Records' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => onPresetChange(item.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              preset === item.id
                ? 'bg-sprout-primary text-white shadow-xs'
                : 'text-sprout-muted hover:text-sprout-text hover:bg-sprout-bg/70'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Date Stepper (Backward / Forward) */}
      {preset !== 'all' && (
        <div className="flex items-center justify-between sm:justify-end gap-2 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[#EAE5D8]">
          <button
            onClick={onNavigatePrevious}
            className="p-1.5 rounded-xl text-sprout-muted hover:text-sprout-text hover:bg-sprout-soft-green/50 transition-colors cursor-pointer"
            title="Previous period"
            aria-label="Previous period"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sprout-bg/70 border border-[#DED8C7] text-xs font-bold text-sprout-text min-w-[140px] justify-center">
            <Calendar className="w-3.5 h-3.5 text-sprout-primary" />
            <span>{currentPeriodLabel}</span>
          </div>

          <button
            onClick={onNavigateNext}
            disabled={!canNavigateNext}
            className={`p-1.5 rounded-xl transition-colors ${
              canNavigateNext
                ? 'text-sprout-muted hover:text-sprout-text hover:bg-sprout-soft-green/50 cursor-pointer'
                : 'text-gray-300 cursor-not-allowed'
            }`}
            title="Next period"
            aria-label="Next period"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
