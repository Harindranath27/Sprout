import React, { useState, useRef } from 'react';
import type { AccountOpeningBalances, Transaction } from '../types/finance';
import {
  exportToExcel,
  exportToJSON,
} from '../utils/backupService';
import type { SproutBackupJSON } from '../utils/backupService';
import { parseBackupFile, type ParsedBackupPreview } from '../utils/backupImport';
import type { CloudBalanceAdjustment } from '../services/cloudFinanceRepository';
import { acquireRestoreLock, buildReplaceConfirmation } from '../utils/restoreSafety';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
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
  accountOpeningBalances: AccountOpeningBalances;
  accountBalances: AccountOpeningBalances;
  accountTrackingStartedAt: number | null;
  lastBackupDate: string | null;
  accountIdentity: string;
  sourceAccount: NonNullable<SproutBackupJSON['sourceAccount']>;
  balanceAdjustments: CloudBalanceAdjustment[];
  onRecordBackup: (dateStr: string) => Promise<void>;
  onRestoreFull: (txs: Transaction[], baseBalance: number, openings: AccountOpeningBalances, trackingStartedAt: number | null) => Promise<void>;
  onImportAdditional: (txs: Transaction[]) => Promise<number>;
}

export const BackupCenterModal: React.FC<BackupCenterModalProps> = ({
  isOpen,
  onClose,
  transactions,
  initialBalance,
  availableBalance,
  accountOpeningBalances,
  accountBalances,
  accountTrackingStartedAt,
  lastBackupDate,
  accountIdentity,
  sourceAccount,
  balanceAdjustments,
  onRecordBackup,
  onRestoreFull,
  onImportAdditional,
}) => {
  useModalScrollLock(isOpen);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const restoreInFlight = useRef(false);
  const [approvedModifications, setApprovedModifications] = useState(false);
  const [parsedPreview, setParsedPreview] = useState<ParsedBackupPreview | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleExportExcel = async () => {
    setIsWorking(true);
    setImportError(null);
    try {
      await exportToExcel(transactions, initialBalance, availableBalance, accountOpeningBalances, accountTrackingStartedAt, accountBalances, balanceAdjustments);
      const dateFormatted = new Date().toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
      });
      await onRecordBackup(dateFormatted);
      setImportStatus('Excel download was started and its backup date was recorded to your account.');
    } catch (error) {
      setImportError(error instanceof Error ? `Excel export or backup-date recording failed: ${error.message}` : 'Excel export or backup-date recording failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleExportJSON = async () => {
    setIsWorking(true);
    setImportError(null);
    try {
      exportToJSON(transactions, initialBalance, accountOpeningBalances, accountTrackingStartedAt, accountBalances, sourceAccount, balanceAdjustments);
      const dateFormatted = new Date().toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
      });
      await onRecordBackup(dateFormatted);
      setImportStatus('JSON download was started and its backup date was recorded to your account.');
    } catch (error) {
      setImportError(error instanceof Error ? `JSON export or backup-date recording failed: ${error.message}` : 'JSON export or backup-date recording failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(null);
    setImportError(null);
    setParsedPreview(null);

    try {
      setParsedPreview(await parseBackupFile(file, transactions));
      setApprovedModifications(false);
    } catch (err) {
      console.error(err);
      setImportError(err instanceof Error ? err.message : 'Could not read the selected file. Check that it is a valid Sprout backup, Excel workbook, or CSV file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const executeRestore = async (mode: 'replace' | 'merge') => {
    if (!parsedPreview) return;
    if (parsedPreview.recordReviews.some((record) => record.status === 'rejected') || parsedPreview.duplicateIdsInFile.length) return;
    if (parsedPreview.recordReviews.some((record) => record.status === 'modified') && !approvedModifications) return;
    if (mode === 'replace' && parsedPreview.settingsErrors.length) return;
    if (!acquireRestoreLock(restoreInFlight)) return;
    setIsWorking(true);
    setImportError(null);
    try {
      if (mode === 'replace') {
        await onRestoreFull(parsedPreview.txs, parsedPreview.initialBalance, parsedPreview.accountOpeningBalances, parsedPreview.accountTrackingStartedAt);
        setImportStatus(`Restored ${parsedPreview.txs.length} transactions as fresh dataset 🌱`);
      } else {
        const inserted = await onImportAdditional(parsedPreview.txs);
        setImportStatus(`Imported ${inserted} new entries (${parsedPreview.txs.length - inserted} duplicates skipped) ✨`);
      }
      setParsedPreview(null);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'The cloud restore failed. Your previous data was not reported as replaced.');
    } finally {
      restoreInFlight.current = false;
      setIsWorking(false);
    }
  };

  const confirmReplace = () => {
    if (!parsedPreview || restoreInFlight.current || isWorking) return;
    const confirmation = buildReplaceConfirmation(accountIdentity, parsedPreview.txs.length, parsedPreview.initialBalance, parsedPreview.accountOpeningBalances, parsedPreview.accountTrackingStartedAt, parsedPreview.settingsDefaults);
    if (window.confirm(confirmation)) {
      void executeRestore('replace');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#26352B]/40 backdrop-blur-xs transition-opacity"
        onClick={() => { if (!isWorking) onClose(); }}
      />

      {/* Modal Dialog */}
      <div role="dialog" aria-modal="true" aria-labelledby="backup-center-title" className="sprout-modal-panel relative w-full max-w-xl bg-sprout-surface rounded-3xl shadow-2xl border border-[#E3DEC9] p-5 sm:p-8 z-10 animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#EAE5D8]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sprout-soft-green flex items-center justify-center text-sprout-primary">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 id="backup-center-title" className="font-serif text-xl font-bold text-sprout-text">
                Data & Backup Center
              </h3>
              <p className="text-xs text-sprout-muted">
                Your journal is private to your signed-in account
              </p>
            </div>
          </div>

          <button
            onClick={() => { if (!isWorking) onClose(); }}
            disabled={isWorking}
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
              Journal entries and settings are loaded from your authenticated Sprout cloud account. Exported files contain this account’s data; browser-local financial records are not imported or changed.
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
        {importError && <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800">{importError}</div>}

        {/* Export Options */}
        <div className="mt-6 space-y-3">
          <h4 className="text-xs uppercase font-bold tracking-wider text-sprout-muted">
            Export Your History
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Excel Export */}
            <button
              onClick={() => void handleExportExcel()}
              disabled={isWorking}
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
              onClick={() => void handleExportJSON()}
              disabled={isWorking}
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
            disabled={isWorking}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isWorking}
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
                <span>Import review: {parsedPreview.sourceName}</span>
              </div>
              <p className="text-amber-900">Destination account: <strong>{accountIdentity}</strong></p>
              {parsedPreview.sourceAccount && <p className="text-amber-800">Backup source: {parsedPreview.sourceAccount.email ?? parsedPreview.sourceAccount.userId} ({parsedPreview.sourceAccount.userId})</p>}
              {parsedPreview.balanceAdjustmentCount > 0 && <p role="alert" className="rounded-xl border border-amber-300 bg-white/70 p-3 text-amber-900">This file contains {parsedPreview.balanceAdjustmentCount} balance adjustment records. Sprout currently exports these records but does not import them; replacement will leave current cloud adjustments unchanged.</p>}
              <p className="text-amber-800 leading-relaxed">
                Found <strong>{parsedPreview.txs.length}</strong> parseable transactions in {parsedPreview.recordReviews.length} source rows. Rejected rows are never sent to the server.
                {parsedPreview.duplicateCount > 0 && (
                  <span className="block mt-0.5 text-amber-700">
                    ⚠️ {parsedPreview.duplicateCount} records have IDs that already exist in your journal.
                  </span>
                )}
              </p>

              {parsedPreview.recordReviews.some((record) => record.status !== 'unchanged') && <div className="space-y-2 rounded-xl border border-amber-200 bg-white/70 p-3">
                {parsedPreview.recordReviews.filter((record) => record.status !== 'unchanged').map((record) => <details key={record.rowNumber} open={record.status === 'rejected'} className="rounded-lg border border-[#EAE5D8] p-2">
                  <summary className="cursor-pointer font-semibold">Row {record.rowNumber} · {record.status} · ID {record.transaction?.id ?? String((record.original as any)?.id ?? (record.original as any)?.['Transaction ID'] ?? '(missing)')}</summary>
                  {record.errors.length > 0 && <p className="mt-2 text-rose-800">{record.errors.join('; ')}</p>}
                  {record.changes.length > 0 && <pre className="mt-2 whitespace-pre-wrap text-[11px]">{JSON.stringify(record.changes, null, 2)}</pre>}
                  <details className="mt-2"><summary className="cursor-pointer">Original source row</summary><pre className="mt-1 whitespace-pre-wrap break-words">{JSON.stringify(record.original, null, 2)}</pre></details>
                </details>)}
              </div>}
              {parsedPreview.recordReviews.some((record) => record.status === 'modified') && <label className="flex gap-2 rounded-xl border border-amber-300 bg-amber-100/70 p-3 text-amber-950"><input type="checkbox" checked={approvedModifications} onChange={(event) => setApprovedModifications(event.target.checked)} disabled={isWorking}/><span>I reviewed and approve the displayed field changes for the modified rows.</span></label>}
              {parsedPreview.duplicateIdsInFile.length > 0 && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-800">Duplicate transaction IDs in this file: {parsedPreview.duplicateIdsInFile.join(', ')}. Resolve these in the source file before importing.</p>}
              {parsedPreview.recordReviews.some((record) => record.status === 'rejected') && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-800">This file contains rejected rows. No import is allowed until they are corrected and the file is selected again.</p>}
              {parsedPreview.settingsErrors.length > 0 && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-800"><p>Replacement settings need correction:</p><ul className="list-disc pl-5">{parsedPreview.settingsErrors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
              <div className="rounded-xl bg-white/70 p-3 text-amber-950"><p className="font-semibold">Replacement settings preview</p><p>Initial balance: ₹{parsedPreview.initialBalance}; Cash ₹{parsedPreview.accountOpeningBalances.cash}; UPI ₹{parsedPreview.accountOpeningBalances.upi}; Bank ₹{parsedPreview.accountOpeningBalances.bank}; tracking {parsedPreview.accountTrackingStartedAt ?? 'not set'}.</p>{parsedPreview.settingsDefaults.length > 0 && <p className="mt-1">Missing settings explicitly reset: {parsedPreview.settingsDefaults.join('; ')}.</p>}<p className="mt-1">These settings are applied only by Replace All Data. Merge imports transactions only and keeps your current settings.</p><p className="mt-1">User preferences and profile settings are not changed by dataset replacement.</p></div>
              <p className="text-[11px] text-amber-900">Merge is a separate operation and is not atomic across its batches.</p>

              <div className="pt-2 flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => void executeRestore('merge')}
                  disabled={isWorking || parsedPreview.txs.length === 0 || parsedPreview.recordReviews.some((record) => record.status === 'rejected') || parsedPreview.duplicateIdsInFile.length > 0 || (parsedPreview.recordReviews.some((record) => record.status === 'modified') && !approvedModifications)}
                  className="px-3.5 py-2 rounded-xl bg-sprout-primary text-white font-semibold hover:bg-sprout-primary-hover transition-colors cursor-pointer"
                >
                  Import (Skip duplicates)
                </button>
                <button
                  onClick={confirmReplace}
                  disabled={isWorking || parsedPreview.txs.length === 0 || parsedPreview.settingsErrors.length > 0 || parsedPreview.recordReviews.some((record) => record.status === 'rejected') || parsedPreview.duplicateIdsInFile.length > 0 || (parsedPreview.recordReviews.some((record) => record.status === 'modified') && !approvedModifications)}
                  className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  Replace All Data
                </button>
                <button
                  onClick={() => setParsedPreview(null)}
                  disabled={isWorking}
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
