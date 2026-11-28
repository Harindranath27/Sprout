import React from 'react';
import { SproutLogo } from './BrandLogo';
import { BookOpen, Calendar, ShieldCheck, Sparkles, MoreVertical, RefreshCw, Trash2, HardDrive } from 'lucide-react';
import type { StorageSaveStatus } from '../hooks/useFinance';

export type NavTab = 'today' | 'journal' | 'insights';

interface NavigationProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  saveStatus: StorageSaveStatus;
  onOpenBackupCenter: () => void;
  onResetData?: () => void;
  onClearData?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentTab,
  onSelectTab,
  saveStatus,
  onOpenBackupCenter,
  onResetData,
  onClearData,
}) => {
  const [showMenu, setShowMenu] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[#F5F2E9]/95 backdrop-blur-md border-b border-[#E3DEC9] transition-all">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between gap-4">
        {/* LEFT: Sprout Logo + Wordmark + Tagline */}
        <div className="flex items-center gap-3 select-none">
          <button
            onClick={() => onSelectTab('today')}
            className="flex items-center gap-3 group text-left transition-transform active:scale-95 cursor-pointer"
            aria-label="Sprout Home"
          >
            <SproutLogo size={42} className="group-hover:rotate-6 transition-transform duration-300 drop-shadow-xs" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-2xl font-bold tracking-tight text-sprout-text group-hover:text-sprout-primary transition-colors">
                  Sprout
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest text-sprout-primary bg-sprout-soft-green px-2 py-0.5 rounded-full hidden sm:inline-block">
                  v3.0
                </span>
              </div>
              <p className="text-[11px] font-medium text-sprout-muted tracking-wide -mt-0.5">
                Mindful money companion
              </p>
            </div>
          </button>
        </div>

        {/* CENTER: Main Navigation Tabs */}
        <nav
          className="flex items-center p-1 bg-sprout-surface rounded-2xl border border-[#DED8C7] shadow-xs"
          aria-label="Main Navigation"
        >
          <button
            onClick={() => onSelectTab('today')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              currentTab === 'today'
                ? 'bg-sprout-primary text-white shadow-xs'
                : 'text-sprout-muted hover:text-sprout-text hover:bg-sprout-bg/70'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Today</span>
          </button>

          <button
            onClick={() => onSelectTab('journal')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              currentTab === 'journal'
                ? 'bg-sprout-primary text-white shadow-xs'
                : 'text-sprout-muted hover:text-sprout-text hover:bg-sprout-bg/70'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Journal</span>
          </button>

          <button
            onClick={() => onSelectTab('insights')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              currentTab === 'insights'
                ? 'bg-sprout-primary text-white shadow-xs'
                : 'text-sprout-muted hover:text-sprout-text hover:bg-sprout-bg/70'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-sprout-yellow" />
            <span>Insights</span>
          </button>
        </nav>

        {/* RIGHT: Status & Backup Quick Button & Settings Menu */}
        <div className="flex items-center gap-2">
          {/* Subtle Saving / Saved State Indicator */}
          <div
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sprout-surface border border-[#DED8C7] text-[11px] font-medium text-sprout-muted shadow-2xs"
            title="Local persistence state"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                saveStatus === 'saved'
                  ? 'bg-emerald-500'
                  : saveStatus === 'saving'
                  ? 'bg-amber-400 animate-ping'
                  : 'bg-rose-500'
              }`}
            />
            <span>{saveStatus === 'saved' ? 'Saved' : 'Saving...'}</span>
          </div>

          {/* Backup Center Quick Access Button */}
          <button
            onClick={onOpenBackupCenter}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sprout-surface hover:bg-sprout-soft-green/40 border border-[#DED8C7] text-xs font-semibold text-sprout-text transition-colors shadow-2xs cursor-pointer"
            title="Open Data & Backup Center"
          >
            <ShieldCheck className="w-4 h-4 text-sprout-primary" />
            <span className="hidden sm:inline">Data & Backup</span>
          </button>

          {/* Options Dropdown Menu */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="text-sprout-muted hover:text-sprout-text p-2.5 rounded-xl bg-sprout-surface hover:bg-[#ede8db] border border-[#DED8C7] transition-colors shadow-2xs cursor-pointer"
              title="More Options"
              aria-label="Settings"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-56 bg-sprout-surface border border-sprout-soft-green/80 rounded-2xl shadow-xl py-2 z-30 text-xs animate-fade-in divide-y divide-[#EAE5D8]">
                  <div className="px-4 py-2 text-[11px] font-semibold text-sprout-muted uppercase tracking-wider">
                    Journal & Data
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => {
                        onOpenBackupCenter();
                        setShowMenu(false);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-sprout-soft-green/35 text-sprout-text transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <HardDrive className="w-3.5 h-3.5 text-sprout-primary" />
                      <span>Data & Backup Center</span>
                    </button>
                    <button
                      onClick={() => {
                        onResetData?.();
                        setShowMenu(false);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-sprout-soft-green/35 text-sprout-text transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-sprout-primary" />
                      <span>Restore sample journal</span>
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm('Clear all entries and start with a clean slate?')) {
                          onClearData?.();
                        }
                        setShowMenu(false);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-rose-50 text-rose-600 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Start fresh (Clear all)</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
