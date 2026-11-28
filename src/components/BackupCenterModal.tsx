import React, { useState, useRef } from 'react';
import type { Transaction } from '../types/finance';
import {
  exportToExcel,
  exportToJSON,
  validateImportedTransactions,
} from '../utils/backupService';
import type { SproutBackupJSON } from '../utils/backupService';
import {
  ShieldCheck,
  FileSpreadsheet,
  Download,
  Upload,
  X,
  FileCheck,
  CheckCircle2,
  HardDrive,
} from 'lucide-react';

interface BackupCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  initialBalance: number;
  availableBalance: number;
  lastBackupDate: string | null;
  onRecordBackup: (dateStr: string) => void;
  onRestoreFull: (txs: Transaction[], baseBalance?: number) => void;
  onImportAdditional: (txs: Transaction[]) => void;
}

export const BackupCenterModal: React.FC<BackupCenterModalProps> = ({
  isOpen,
  onClose,
  transactions,
  initialBalance,
  availableBalance,
  lastBackupDate,
  onRecordBackup,
  onRestoreFull,
  onImportAdditional,
}) => {
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [parsedPreview, setParsedPreview] = useState<{
    txs: Transaction[];
    balance?: number;
    sourceName: string;
    duplicateCount: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleExportExcel = () => {
    exportToExcel(transactions, initialBalance, availableBalance);
    const dateFormatted = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    onRecordBackup(dateFormatted);
  };

  const handleExportJSON = () => {
    exportToJSON(transactions, initialBalance);
    const dateFormatted = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    onRecordBackup(dateFormatted);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const fileName = file.name.toLowerCase();

      if (fileName.endsWith('.json')) {
        const text = await file.text();
        const json: SproutBackupJSON = JSON.parse(text);

        if (!json.data || !Array.isArray(json.data.transactions)) {
          alert('Invalid Sprout backup JSON format.');
          return;
        }

        const { valid, errors } = validateImportedTransactions(json.data.transactions);
        if (errors.length > 0 && valid.length === 0) {
          alert(`Could not parse transactions: ${errors.slice(0, 3).join(', ')}`);
          return;
        }

        const existingIds = new Set(transactions.map((t) => t.id));
        const dupes = valid.filter((t) => existingIds.has(t.id)).length;

        setParsedPreview({
          txs: valid,
          balance: json.data.initialBalance,
          sourceName: file.name,
          duplicateCount: dupes,
        });
      } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv')) {
        const XLSX = await import('xlsx');
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer);
        const firstSheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheetName];
        const rows = XLSX.utils.sheet_to_json(sheet);

        const { valid } = validateImportedTransactions(rows);
        if (valid.length === 0) {
          alert('Could not find recognizable transactions in the spreadsheet.');
          return;
        }

        const existingIds = new Set(transactions.map((t) => t.id));
        const dupes = valid.filter((t) => existingIds.has(t.id)).length;

        setParsedPreview({
          txs: valid,
          sourceName: file.name,
          duplicateCount: dupes,
        });
      } else {
        alert('Please choose a .json, .xlsx, or .csv file.');
      }
    } catch (err) {
      console.error(err);
      alert('Error reading the selected file. Please ensure it is a valid format.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const executeRestore = (mode: 'replace' | 'merge') => {
    if (!parsedPreview) return;

    if (mode === 'replace') {
      onRestoreFull(parsedPreview.txs, parsedPreview.balance);
      setImportStatus(
        `Restored ${parsedPreview.txs.length} transactions as fresh dataset 🌱`
      );
    } else {
      onImportAdditional(parsedPreview.txs);
      setImportStatus(
        `Imported ${parsedPreview.txs.length - parsedPreview.duplicateCount} new entries (${parsedPreview.duplicateCount} duplicates skipped) ✨`
      );
    }
    setParsedPreview(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#26352B]/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-xl bg-sprout-surface rounded-3xl shadow-2xl border border-[#E3DEC9] p-6 sm:p-8 z-10 max-h-[92vh] overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#EAE5D8]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sprout-soft-green flex items-center justify-center text-sprout-primary">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-bold text-sprout-text">
                Data & Backup Center
              </h3>
              <p className="text-xs text-sprout-muted">
                Your money journal is local-first & securely preserved
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-sprout-muted hover:text-sprout-text hover:bg-sprout-soft-green/30 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Safety Status Card */}
        <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#FAF6ED] to-[#EFF5EB] border border-sprout-soft-green/80 flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-sprout-primary shadow-2xs flex-shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div className="flex-1 text-xs text-sprout-text">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-bold text-sm">🌱 Your data is growing safely</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <p className="text-sprout-muted leading-relaxed">
              Saved locally in this browser only. Hosting on Vercel does not sync records between devices. Export backups regularly; additions and edits are stored in IndexedDB and browser storage without third-party servers.
            </p>
            <div className="mt-2.5 flex items-center gap-4 text-xs font-semibold text-sprout-primary">
              <span>{transactions.length} records stored</span>
              <span>·</span>
              <span>
                Last exported: {lastBackupDate ? lastBackupDate : 'Never yet'}
              </span>
            </div>
          </div>
        </div>

        {/* Status Toast inside Modal */}
        {importStatus && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{importStatus}</span>
          </div>
        )}

        {/* Export Options */}
        <div className="mt-6 space-y-3">
          <h4 className="text-xs uppercase font-bold tracking-wider text-sprout-muted">
            Export Your History
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Excel Export */}
            <button
              onClick={handleExportExcel}
              className="p-4 rounded-2xl border border-[#E3DEC9] bg-white hover:bg-sprout-bg/60 transition-all text-left flex items-start gap-3 group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-sprout-text group-hover:text-sprout-primary transition-colors">
                  Export Excel (.xlsx)
                </p>
                <p className="text-[11px] text-sprout-muted mt-0.5">
                  5 organized sheets: Transactions, Monthly, Category & Payment breakdown.
                </p>
              </div>
            </button>

            {/* Complete JSON Backup */}
            <button
              onClick={handleExportJSON}
              className="p-4 rounded-2xl border border-[#E3DEC9] bg-white hover:bg-sprout-bg/60 transition-all text-left flex items-start gap-3 group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-sprout-soft-green text-sprout-primary flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <Download className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-sprout-text group-hover:text-sprout-primary transition-colors">
                  Complete Backup (.json)
                </p>
                <p className="text-[11px] text-sprout-muted mt-0.5">
                  Full dataset snapshot for 100% complete restoration anytime.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Restore & Import Section */}
        <div className="mt-6 pt-5 border-t border-[#EAE5D8]">
          <h4 className="text-xs uppercase font-bold tracking-wider text-sprout-muted mb-2">
            Restore or Import File
          </h4>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.xlsx,.xls,.csv"
            onChange={handleFileSelect}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3.5 px-4 rounded-2xl border border-dashed border-sprout-primary/40 bg-sprout-soft-green/20 hover:bg-sprout-soft-green/40 text-sprout-text transition-all text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-sprout-primary" />
            <span>Select Backup File (.json, .xlsx, .csv) to Preview</span>
          </button>

          {/* Validation & Import Preview Dialog */}
          {parsedPreview && (
            <div className="mt-4 p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs space-y-3">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <FileCheck className="w-4 h-4" />
                <span>File Verified: {parsedPreview.sourceName}</span>
              </div>
              <p className="text-amber-800 leading-relaxed">
                Found <strong>{parsedPreview.txs.length}</strong> valid transactions.
                {parsedPreview.duplicateCount > 0 && (
                  <span className="block mt-0.5 text-amber-700">
                    ⚠️ {parsedPreview.duplicateCount} records have IDs that already exist in your journal.
                  </span>
                )}
              </p>

              <div className="pt-2 flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => executeRestore('merge')}
                  className="px-3.5 py-2 rounded-xl bg-sprout-primary text-white font-semibold hover:bg-sprout-primary-hover transition-colors cursor-pointer"
                >
                  Import (Skip duplicates)
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Warning: This will replace your current transactions with this backup file. Proceed?')) {
                      executeRestore('replace');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  Replace All Data
                </button>
                <button
                  onClick={() => setParsedPreview(null)}
                  className="px-3 py-2 text-sprout-muted hover:text-sprout-text transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
