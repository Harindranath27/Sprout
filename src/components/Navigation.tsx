import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
      <div className="max-w-[1536px] mx-auto px-3 sm:px-6 lg:px-8 min-h-18 sm:min-h-20 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4 overflow-visible">
        {/* Full approved logo image; scale proportionally and let the navbar grow to fit. */}
        <div className="order-1 flex items-center gap-3 select-none">
          <button
            onClick={() => onSelectTab('today')}
            className="flex items-center group text-left transition-transform active:scale-95 cursor-pointer"
            aria-label="Sprout Home"
          >
            <img
              src="/sprout-logo-full.png"
              alt="Sprout — Grow Better Money Habits."
              className="block h-auto w-[min(62vw,240px)] md:w-[240px] xl:w-[300px] object-contain"
              draggable={false}
            />
          </button>
        </div>

        {/* CENTER: Main Navigation Tabs with shared layout pill animation */}
        <nav
          className="order-3 sm:order-2 basis-full sm:basis-auto flex justify-center items-center p-1 bg-sprout-surface rounded-2xl border border-[#DED8C7] shadow-xs relative"
          aria-label="Main Navigation"
        >
          {(
            [
              { id: 'today' as NavTab, label: 'Today', icon: Calendar },
              { id: 'journal' as NavTab, label: 'Journal', icon: BookOpen },
              { id: 'insights' as NavTab, label: 'Insights', icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`relative flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer z-10 ${
                  isActive ? 'text-white' : 'text-sprout-muted hover:text-sprout-text'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeNavIndicator"
                    className="absolute inset-0 bg-sprout-primary rounded-xl shadow-xs -z-10"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                <Icon className={`w-3.5 h-3.5 ${tab.id === 'insights' && !isActive ? 'text-sprout-yellow' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* RIGHT: Status & Backup Quick Button & Settings Menu */}
        <div className="order-2 sm:order-3 flex items-center gap-2">
          {/* Subtle Saving / Saved State Indicator with micro-pulse */}
          <div
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sprout-surface border border-[#DED8C7] text-[11px] font-medium text-sprout-muted shadow-2xs"
            title="Local persistence state"
          >
            <motion.span
              animate={saveStatus === 'saving' ? { scale: [1, 1.4, 1] } : { scale: 1 }}
              transition={{ repeat: saveStatus === 'saving' ? Infinity : 0, duration: 0.8 }}
              className={`w-2 h-2 rounded-full ${
                saveStatus === 'saved'
                  ? 'bg-emerald-500'
                  : saveStatus === 'saving'
                  ? 'bg-amber-400'
                  : 'bg-rose-500'
              }`}
            />
            <span className="capitalize">{saveStatus}</span>
          </div>

          {/* Backup Center Quick Access Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenBackupCenter}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sprout-surface hover:bg-sprout-soft-green/40 border border-[#DED8C7] text-xs font-semibold text-sprout-text transition-colors shadow-2xs cursor-pointer"
            title="Open Data & Backup Center"
          >
            <ShieldCheck className="w-4 h-4 text-sprout-primary" />
            <span className="hidden sm:inline">Data & Backup</span>
          </motion.button>

          {/* Options Dropdown Menu */}
          <div className="relative">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowMenu(!showMenu)}
              className="text-sprout-muted hover:text-sprout-text p-2.5 rounded-xl bg-sprout-surface hover:bg-[#ede8db] border border-[#DED8C7] transition-colors shadow-2xs cursor-pointer"
              title="More Options"
              aria-label="Settings"
            >
              <MoreVertical className="w-4 h-4" />
            </motion.button>

            <AnimatePresence>
              {showMenu && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setShowMenu(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 mt-2 w-56 bg-sprout-surface border border-sprout-soft-green/80 rounded-2xl shadow-xl py-2 z-30 text-xs divide-y divide-[#EAE5D8]"
                  >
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
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
