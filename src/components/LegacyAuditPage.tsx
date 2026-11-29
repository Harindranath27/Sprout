import { useState } from 'react';
import { AlertTriangle, ArrowLeft, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { buildRawBackup, collectLegacyAudit, downloadRawBackup } from '../utils/browserLegacyAudit';
import type { TransactionInventory } from '../utils/legacyAudit';

type Snapshot = Awaited<ReturnType<typeof collectLegacyAudit>>;

function money(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 8 }).format(value);
}

function Inventory({ title, value }: { title: string; value: TransactionInventory | undefined }) {
  if (!value) return <section className="rounded-2xl border border-[#E3DEC9] bg-white p-5"><h3 className="font-bold">{title}</h3><p className="mt-2 text-sm text-sprout-muted">No readable transaction store.</p></section>;
  return <section className="rounded-2xl border border-[#E3DEC9] bg-white p-5">
    <h3 className="font-serif text-lg font-bold">{title}</h3>
    <p className="mt-1 text-sm text-sprout-muted">{value.recordCount} records · {value.uniqueIdCount} unique IDs · {value.duplicateIds.length} duplicate IDs</p>
    <div className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
      {(['income', 'expense', 'transfer'] as const).map((type) => <div className="rounded-xl bg-[#F5F2E9] p-3" key={type}><div className="capitalize text-sprout-muted">{type}</div><b>{value[type].count} · {money(value[type].total)}</b></div>)}
      <div className="rounded-xl bg-[#F5F2E9] p-3">Missing IDs <b>{value.missingIds}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">Invalid amounts <b>{value.invalidAmounts.length}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">Over 2 decimals <b>{value.excessPrecision.length}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">Unsupported range <b>{value.unsupportedMoney.length}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">Invalid dates <b>{value.invalidDates.length}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">Missing type <b>{value.missingTypes.length}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">No account <b>{value.missingAccounts.length}</b></div>
      <div className="rounded-xl bg-[#F5F2E9] p-3">May not map <b>{value.unmappableRecords.length}</b></div>
    </div>
    {!!value.duplicateIds.length && <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Duplicate IDs</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap">{value.duplicateIds.join('\n')}</pre></details>}
    {!!value.unmappableRecords.length && <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Records with issues (original IDs)</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">{JSON.stringify(value.unmappableRecords, null, 2)}</pre></details>}
  </section>;
}

export function LegacyAuditPage({ onClose }: { onClose: () => void }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [backupState, setBackupState] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const scan = async () => {
    setBusy(true); setBackupState(null);
    try { setSnapshot(await collectLegacyAudit()); }
    catch (error) { setBackupState(error instanceof Error ? `Audit failed: ${error.message}` : 'Audit failed.'); }
    finally { setBusy(false); }
  };

  const exportBackup = async () => {
    if (!snapshot) return;
    setBusy(true);
    try {
      const backup = await buildRawBackup(snapshot);
      const result = backup.audit.verification;
      setBackupState(result.verified
        ? `Backup verified. Record counts and source values match. ${result.checksum ? `SHA-256: ${result.checksum}` : 'Checksum unavailable in this browser.'}`
        : `Backup created but not fully verified. ${[...result.backupErrors, ...(result.sourcesReadable ? [] : ['One or more sources were unreadable']), ...(result.sourceValuesMatch ? [] : ['Serialized backup values differ from the source snapshot'])].join('; ') || 'Checksum unavailable or verification incomplete.'}`);
      downloadRawBackup(backup);
    } catch (error) { setBackupState(error instanceof Error ? `Backup could not be verified: ${error.message}` : 'Backup could not be verified.'); }
    finally { setBusy(false); }
  };

  const local = snapshot?.audit.sources.localStorage;
  const idb = snapshot?.indexedDBSnapshot;
  const settings = snapshot?.audit.settings;
  const jsonState = local?.keys.sprout_transactions_v1;
  const parseOpenings = (raw: unknown) => {
    if (typeof raw !== 'string') return null;
    try { return JSON.parse(raw) as Record<string, unknown>; } catch { return null; }
  };
  const localOpenings = parseOpenings(settings?.localStorage.accountOpeningBalances?.value);
  const localSettingValue = (key: 'initialBalance' | 'accountTrackingStartedAt' | 'lastBackupDate') => settings?.localStorage[key]?.value ?? null;
  const idbOpenings = settings?.indexedDB.accountOpeningBalances as Record<string, unknown> | null;
  const localSettingsRows = [
    ['Initial balance', localSettingValue('initialBalance'), settings?.indexedDB.initialBalance],
    ['Cash opening balance', localOpenings?.cash ?? settings?.localStorage.accountOpeningBalances?.value ?? null, idbOpenings?.cash ?? null],
    ['UPI opening balance', localOpenings?.upi ?? settings?.localStorage.accountOpeningBalances?.value ?? null, idbOpenings?.upi ?? null],
    ['Bank opening balance', localOpenings?.bank ?? settings?.localStorage.accountOpeningBalances?.value ?? null, idbOpenings?.bank ?? null],
    ['Tracking start timestamp', localSettingValue('accountTrackingStartedAt'), settings?.indexedDB.accountTrackingStartedAt],
    ['Last backup date', localSettingValue('lastBackupDate'), settings?.indexedDB.lastBackupDate],
  ];

  return <main className="min-h-screen bg-sprout-bg px-4 py-8 text-sprout-text sm:px-8">
    <div className="mx-auto max-w-6xl">
      <button onClick={onClose} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-sprout-primary"><ArrowLeft size={17}/> Return to Sprout</button>
      <header className="rounded-3xl border border-[#E3DEC9] bg-sprout-surface p-6 sm:p-8">
        <div className="flex items-start gap-4"><div className="rounded-2xl bg-sprout-soft-green p-3 text-sprout-primary"><ShieldCheck size={25}/></div><div><p className="text-xs font-bold uppercase tracking-widest text-sprout-primary">Developer tool</p><h1 className="mt-1 font-serif text-3xl font-bold">Legacy storage audit</h1><p className="mt-2 break-all text-sm text-sprout-muted">Website origin: {window.location.origin}</p></div></div>
        <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 font-bold text-amber-950">READ-ONLY LEGACY DATA AUDIT. NO DATA WILL BE MODIFIED OR UPLOADED.</div>
        <p className="mt-3 text-sm text-sprout-muted">The scanner reads the listed browser values independently. It does not use the old finance hook, write browser storage, or connect to Supabase.</p>
        <div className="mt-5 flex flex-wrap gap-3"><button onClick={() => void scan()} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-sprout-primary px-4 py-3 font-semibold text-white disabled:opacity-60"><RefreshCw size={16}/>{snapshot ? 'Refresh read-only scan' : 'Start read-only scan'}</button><button onClick={() => void exportBackup()} disabled={busy || !snapshot} className="inline-flex items-center gap-2 rounded-xl border border-sprout-primary px-4 py-3 font-semibold text-sprout-primary disabled:opacity-40"><Download size={16}/>Download raw JSON backup</button></div>
        {backupState && <p role="status" className="mt-3 break-all text-sm">{backupState}</p>}
      </header>

      {!snapshot ? <div className="mt-6 rounded-2xl bg-white p-6 text-sm text-sprout-muted">Start a scan to read browser-local data. No browser values are read until you press the button.</div> : <>
        <section className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E3DEC9] bg-white p-5"><h2 className="font-serif text-xl font-bold">LocalStorage</h2>{Object.entries(local!.keys).map(([key, value]) => <div key={key} className="border-b border-[#eee9dc] py-3"><div className="flex justify-between gap-3 text-sm"><code className="break-all">{key}</code><b>{value.error ? 'Unreadable' : value.exists ? 'Present' : 'Absent'}</b></div><pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap text-xs text-sprout-muted">{value.error ?? (value.exists ? String(value.value) : '—')}</pre></div>)}</div>
          <div className="rounded-2xl border border-[#E3DEC9] bg-white p-5"><h2 className="font-serif text-xl font-bold">IndexedDB</h2><p className="mt-2 text-sm">sprout_db: <b>{idb?.exists ? `present, version ${idb.version}` : idb?.supported ? 'absent or not safely inspectable' : 'unsupported'}</b></p>{idb?.error && <p className="mt-2 text-sm text-amber-800">{idb.error}</p>}<p className="mt-2 text-sm">Object stores: {idb?.storeNames.join(', ') || 'none reported'}</p>{Object.entries(idb?.stores ?? {}).map(([name, store]: [string, any]) => <div key={name} className="mt-3 rounded-xl bg-[#F5F2E9] p-3 text-sm"><b>{name}</b>: {store.recordCount} records · key path {JSON.stringify(store.keyPath)} · indexes {store.indexes.join(', ') || 'none'}{name === 'metadata' && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(store.records, null, 2)}</pre>}</div>)}</div>
        </section>

        <section className="mt-5 rounded-2xl border border-[#E3DEC9] bg-white p-5"><h2 className="font-serif text-xl font-bold">Source comparison</h2><p className="mt-2 text-sm">{snapshot.audit.comparison.localCount} LocalStorage transactions; {snapshot.audit.comparison.indexedDbCount} IndexedDB transactions. Sources are not combined.</p><div className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div>Only in LocalStorage: <b>{snapshot.audit.comparison.localOnly.length}</b></div><div>Only in IndexedDB: <b>{snapshot.audit.comparison.indexedDbOnly.length}</b></div><div>Same ID and identical record: <b>{snapshot.audit.comparison.identical.length}</b></div><div>Same ID but differing/duplicated: <b>{snapshot.audit.comparison.differing.length}</b></div></div><details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold">Show IDs by difference</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap">{JSON.stringify({ localOnly: snapshot.audit.comparison.localOnly, indexedDbOnly: snapshot.audit.comparison.indexedDbOnly, identical: snapshot.audit.comparison.identical, differing: snapshot.audit.comparison.differing }, null, 2)}</pre></details>{jsonState?.exists && typeof jsonState.value === 'string' && (() => { try { JSON.parse(jsonState.value); return null; } catch { return <p className="mt-3 text-sm text-red-700">LocalStorage transaction JSON is malformed; the original raw value remains in the backup. Local transaction inventory cannot be completed.</p>; } })()}</section>

        <section className="mt-5"><h2 className="mb-3 font-serif text-xl font-bold">Transaction inventory</h2><div className="grid gap-5 lg:grid-cols-2"><Inventory title="LocalStorage transactions" value={local?.inventory}/><Inventory title="IndexedDB transactions" value={idb?.exists ? (snapshot.audit.sources.indexedDB as any).inventory : undefined}/></div></section>

        <section className="mt-5 rounded-2xl border border-[#E3DEC9] bg-white p-5"><h2 className="font-serif text-xl font-bold">Settings by source</h2><div className="mt-3 overflow-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead><tr><th className="p-2">Setting</th><th className="p-2">LocalStorage raw</th><th className="p-2">IndexedDB metadata raw</th></tr></thead><tbody>{localSettingsRows.map(([label, ls, db]) => <tr key={String(label)} className="border-t border-[#eee9dc]"><td className="p-2">{String(label)}</td><td className="p-2"><pre className="whitespace-pre-wrap">{JSON.stringify(ls)}</pre></td><td className="p-2"><pre className="whitespace-pre-wrap">{JSON.stringify(db)}</pre></td></tr>)}</tbody></table></div></section>

        {!snapshot.audit.verification.sourcesReadable && <div className="mt-5 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm"><AlertTriangle className="shrink-0"/><span>At least one source could not be read or parsed completely. Any downloaded backup will be marked unverified.</span></div>}
      </>}
      <footer className="mt-8 text-center text-xs text-sprout-muted">This page performs no migration and uploads no data.</footer>
    </div>
  </main>;
}
