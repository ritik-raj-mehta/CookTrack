import { useEffect, useMemo, useState } from 'react';
import { Modal, Switch } from 'antd';
import { FiArrowRight, FiBell, FiCheck, FiClock, FiSettings, FiSun } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import apiClient from '../services/api';
import type { KitchenItem } from '../types/KitchenTypes';
import { expiryDays } from '../utils/inventory';
import UseItemModal from './UseItemModal';

type Preferences = { enabled: boolean; daysAhead: number };
const defaults: Preferences = { enabled: true, daysAhead: 3 };

export default function EatFirst({ items, loading, error: inventoryError, onRetry }: { items: KitchenItem[]; loading: boolean; error: string | null; onRetry: () => void }) {
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [draft, setDraft] = useState(defaults);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'soon' | 'expired'>('soon');
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<KitchenItem | null>(null);
  const [today, setToday] = useState(() => new Date().toDateString());

  useEffect(() => {
    const controller = new AbortController();
    apiClient.get('/api/auth/expiry-reminders', { signal: controller.signal }).then(response => {
      setPreferences(response.data.preferences); setDraft(response.data.preferences); setPreferencesLoaded(true);
    }).catch(() => { if (!controller.signal.aborted) setError('Could not load your reminder preferences. Reopen this page to retry.'); });
    const timer = window.setInterval(() => setToday(new Date().toDateString()), 60000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, []);

  const groups = useMemo(() => {
    const dated = items.filter(item => item.quantity > 0).map(item => ({ item, days: expiryDays(item.expiryDate, new Date(today)) }))
      .filter((entry): entry is { item: KitchenItem; days: number } => entry.days !== null)
      .sort((a, b) => a.days - b.days || a.item.productName.localeCompare(b.item.productName));
    return { soon: dated.filter(entry => entry.days >= 0 && entry.days <= preferences.daysAhead), expired: dated.filter(entry => entry.days < 0) };
  }, [items, preferences.daysAhead, today]);
  const entries = groups[tab];
  const visible = expanded ? entries : entries.slice(0, 6);
  const save = async () => {
    setSaving(true); setError('');
    try {
      const response = await apiClient.put('/api/auth/expiry-reminders', draft);
      setPreferences(response.data.preferences); setSettingsOpen(false); setNotice('Your reminder preferences are saved.');
    } catch { setError('Could not save your preferences. Please try again.'); }
    finally { setSaving(false); }
  };
  return <section aria-labelledby="eat-first-title" className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
    <div className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 p-5 text-white sm:p-7">
      <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[35px] border-white/5" />
      <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div className="max-w-lg">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200"><FiSun />A little planning, less waste</span>
          <h2 id="eat-first-title" className="mt-3 font-serif text-3xl font-bold sm:text-4xl">Good food. Better timing.</h2>
          <p className="mt-2 text-sm leading-relaxed text-emerald-100/80">Your eat-first shelf. Give these ingredients a place in your next meal.</p>
          <Link to="/recipes" className="mt-3 inline-flex min-h-11 items-center gap-2 text-xs font-bold text-emerald-200 hover:text-white">Find a meal for these ingredients<FiArrowRight /></Link>
        </div>
        <button onClick={() => { setDraft(preferences); setError(''); setSettingsOpen(true); }} disabled={!preferencesLoaded} className="flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-semibold transition hover:bg-white/20 disabled:opacity-50"><FiSettings />Reminder settings</button>
      </div>
      <div className="relative mt-6 grid grid-cols-3 divide-x divide-white/15 rounded-2xl border border-white/15 bg-black/10 py-4">
        {[{ label: 'Use today', value: groups.soon.filter(entry => entry.days === 0).length }, { label: `Next ${preferences.daysAhead} ${preferences.daysAhead === 1 ? 'day' : 'days'}`, value: groups.soon.length }, { label: 'Past expiry', value: groups.expired.length }].map(({ label, value }) => <div key={label} className="px-2 text-center"><p className="text-2xl font-bold sm:text-3xl">{loading ? '—' : value}</p><p className="mt-1 text-[10px] text-emerald-100/80 sm:text-xs">{label}</p></div>)}
      </div>
    </div>
    <div className="p-4 sm:p-6">
      {preferences.enabled && preferencesLoaded && !loading && !inventoryError && groups.soon.length > 0 && <div role="status" className="mb-5 flex items-start gap-3 rounded-xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><FiBell className="mt-0.5 shrink-0 text-base" /><p><strong>{groups.soon.length} {groups.soon.length === 1 ? 'ingredient needs' : 'ingredients need'} attention.</strong> Your reminder window is {preferences.daysAhead} {preferences.daysAhead === 1 ? 'day' : 'days'}. Start with the earliest date below.</p></div>}
      {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 text-xs text-emerald-700 dark:text-emerald-300"><span className="flex items-center gap-2"><FiCheck />{notice}</span><button aria-label="Dismiss confirmation" onClick={() => setNotice('')} className="min-h-11 px-2">Dismiss</button></div>}
      {error && !settingsOpen && <p role="alert" className="mb-4 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" aria-label="Expiry groups">
          {([{ value: 'soon', label: 'Eat first', count: groups.soon.length }, { value: 'expired', label: 'Past expiry', count: groups.expired.length }] as const).map(option => <button key={option.value} aria-pressed={tab === option.value} onClick={() => { setTab(option.value); setExpanded(false); }} className={`min-h-11 rounded-lg px-3 text-xs font-semibold transition sm:px-4 ${tab === option.value ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}>{option.label}<span className="ml-2 text-[10px] opacity-60">{option.count}</span></button>)}
        </div>
        <Link to="/kitchenitems" className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">Open pantry<FiArrowRight /></Link>
      </div>
      {inventoryError ? <div role="alert" className="rounded-2xl bg-rose-50 p-5 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">Could not load your pantry.<button onClick={onRetry} className="ml-2 min-h-11 font-bold underline">Try again</button></div> : loading ? <div role="status" aria-label="Loading expiry shelf" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map(key => <div key={key} className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}</div> : entries.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center dark:border-slate-700 dark:bg-slate-800/30"><FiCheck className="mx-auto mb-3 text-3xl text-emerald-500" /><h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">{tab === 'expired' ? 'Nothing past its expiry' : items.length === 0 ? 'Your eat-first shelf starts here' : 'A little breathing room'}</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">{tab === 'expired' ? 'Keep checking dates as you use and restock your pantry.' : 'Add expiry dates to your pantry items. Ingredients within your reminder window will appear here.'}</p><Link to="/additemstokitchen" className="mt-4 inline-flex min-h-11 items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">Add an ingredient<FiArrowRight /></Link></div> : <>
        {tab === 'expired' && <p className="mb-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">These items are past their recorded expiry. Review them separately and record any waste.</p>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map(({ item, days }) => <article key={item._id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200/80 p-4 transition hover:border-emerald-300 dark:border-slate-800 dark:hover:border-emerald-800">
          <div className="mb-4 flex items-center justify-between gap-2"><span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-bold ${days < 0 ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' : days === 0 ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'}`}><FiClock />{days < 0 ? `${Math.abs(days)}d past expiry` : days === 0 ? 'Use today' : `${days}d left`}</span><span className="max-w-[45%] truncate text-[10px] text-slate-400">{item.storageLocation}</span></div>
          <h3 className="break-words text-base font-bold text-slate-900 dark:text-white">{item.productName}</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.quantity} {item.unit} · {item.category || 'Pantry'}</p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-5"><span className="text-[11px] text-slate-400">{item.expiryDate}</span><button onClick={() => setSelected(item)} className="min-h-11 rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-emerald-100 hover:text-emerald-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-950">{days < 0 ? 'Review item' : 'Log usage'}<FiArrowRight className="ml-2 inline" /></button></div>
        </article>)}</div>
        {entries.length > 6 && <button onClick={() => setExpanded(!expanded)} className="mt-4 min-h-11 w-full rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">{expanded ? 'Show less' : `Show all ${entries.length} ingredients`}</button>}
      </>}
    </div>
    <Modal open={settingsOpen} title="Make reminders work for you" onCancel={() => { if (!saving) setSettingsOpen(false); }} footer={null} width={440} centered maskClosable={!saving} keyboard={!saving} closable={!saving}>
      <div className="space-y-5 pt-3"><p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">Your personal in-app reminders appear on the Kitchen Hub. Preferences are saved to your account.</p>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><label htmlFor="expiry-reminders" className="text-sm font-semibold">Expiry reminders</label><Switch id="expiry-reminders" checked={draft.enabled} onChange={enabled => setDraft(previous => ({ ...previous, enabled }))} /></div>
        <label className="block text-xs font-semibold">Show ingredients expiring within<select value={draft.daysAhead} onChange={event => setDraft(previous => ({ ...previous, daysAhead: Number(event.target.value) }))} className="mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">{[1, 3, 7, 14].map(days => <option key={days} value={days}>{days} {days === 1 ? 'day' : 'days'}</option>)}</select></label>
        <p className="text-xs leading-relaxed text-slate-400">The eat-first shelf stays available when reminders are off. No emails or push notifications are sent.</p>
        {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <button disabled={saving} onClick={save} className="min-h-12 w-full rounded-xl bg-emerald-600 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50">{saving ? 'Saving…' : 'Save preferences'}</button>
      </div>
    </Modal>
    {selected && <UseItemModal key={selected._id} item={{ ...selected, expiryDate: selected.expiryDate || '', notes: selected.notes || '' }} onClose={() => setSelected(null)} />}
  </section>;
}
