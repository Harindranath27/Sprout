import React from 'react';
import { getGreeting } from '../utils/formatters';
import { BookOpen, Calendar, RefreshCw, Trash2, MoreVertical } from 'lucide-react';

export type NavTab = 'today' | 'journal';

interface HeaderProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onResetData?: () => void;
  onClearData?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  onResetData,
  onClearData,
}) => {
  const { greeting, icon } = getGreeting();
  const [showMenu, setShowMenu] = React.useState(false);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="pt-6 sm:pt-8 pb-5 px-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e8e4d8] mb-6">
      {/* Brand / Greeting */}
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-sprout-primary bg-sprout-soft-green/70 px-2.5 py-0.5 rounded-full inline-block">
            {todayFormatted}
          </span>
          <span className="text-[11px] font-medium text-sprout-muted">Sprout 🌱</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-sprout-text flex items-center gap-2">
          {currentTab === 'today' ? (
            <>
              {greeting} {icon}
            </>
          ) : (
            <>
              Your Money Journal <span className="text-xl sm:text-2xl">📖</span>
            </>
          )}
        </h1>
        <p className="text-sprout-muted text-xs sm:text-sm mt-1">
          {currentTab === 'today'
            ? "Let's keep track of today."
            : "Everything you've recorded, in one calm place."}
        </p>
      </div>

      {/* Navigation & Controls */}
      <div className="flex items-center justify-between sm:justify-end gap-2.5">
        {/* Minimal Segmented Tab Navigation */}
        <nav
          className="flex items-center p-1 bg-sprout-surface rounded-2xl border border-[#ded8c7] shadow-xs"
          aria-label="Views"
        >
          <button
            onClick={() => onSelectTab('today')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              currentTab === 'today'
                ? 'bg-sprout-primary text-white shadow-xs'
                : 'text-sprout-muted hover:text-sprout-text'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Today</span>
          </button>
          <button
            onClick={() => onSelectTab('journal')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              currentTab === 'journal'
                ? 'bg-sprout-primary text-white shadow-xs'
                : 'text-sprout-muted hover:text-sprout-text'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Journal</span>
          </button>
        </nav>

        {/* Data menu dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="text-sprout-muted hover:text-sprout-text p-2 rounded-xl bg-sprout-surface hover:bg-[#ede8db] border border-[#ded8c7] transition-colors"
            title="Options & Data"
            aria-label="Options"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setShowMenu(false)}
              />
              <div className="absolute right-0 mt-1.5 w-52 bg-sprout-surface border border-sprout-soft-green/60 rounded-2xl shadow-xl py-1.5 z-30 text-xs animate-fade-in divide-y divide-sprout-soft-green/20">
                <button
                  onClick={() => {
                    onResetData?.();
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-sprout-soft-green/30 text-sprout-text transition-colors flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-sprout-primary" />
                  <span>Restore sample records</span>
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Start fresh by clearing all transactions?')) {
                      onClearData?.();
                    }
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-rose-50 text-rose-600 transition-colors flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear all entries</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
