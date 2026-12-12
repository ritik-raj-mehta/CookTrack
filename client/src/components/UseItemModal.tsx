import { useState } from 'react';
import { Modal } from 'antd';
import { FiCheckCircle, FiTrash2 } from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import type { AppDispatch } from '../stores/store';
import type { ItemsTypes } from '../types/KitchenTypes';
import { deleteKitchenItem, logItemAction } from '../stores/slices/KitchenSlice';
import { compatibleUnits } from '../utils/inventory';

export default function UseItemModal({ item, onClose, allowDelete = false }: { item: ItemsTypes; onClose: () => void; allowDelete?: boolean }) {
  const dispatch = useDispatch<AppDispatch>();
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [unit, setUnit] = useState(item.unit);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const submit = async (action: 'consumed' | 'wasted' | 'delete') => {
    if (!item._id || busy) return;
    if (action !== 'delete' && (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0)) { setError('Enter the quantity you used.'); return; }
    setBusy(true); setError('');
    try {
      if (action === 'delete') await dispatch(deleteKitchenItem(item._id)).unwrap();
      else await dispatch(logItemAction({ itemId: item._id, action, quantityUsed: Number(quantity), unit, notes })).unwrap();
      onClose();
    } catch (failure) { setError(typeof failure === 'string' ? failure : 'Unable to update this item. Try again.'); }
    finally { setBusy(false); }
  };
  return <Modal open title="A little less in the pantry" onCancel={() => { if (!busy) onClose(); }} footer={null} width={480} centered closable={!busy} maskClosable={!busy} keyboard={!busy}>
    <div className="space-y-5 pt-3">
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
        <p className="break-words text-base font-bold text-slate-900 dark:text-white">{item.productName}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.quantity} {item.unit} available · {item.storageLocation || 'Pantry'}</p>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">Log just what you used. We’ll keep the rest in your pantry.</p>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(90px,0.6fr)] gap-3">
        <label className="text-xs font-semibold">Quantity<input autoFocus type="number" min="0.000001" step="any" value={quantity} onChange={event => setQuantity(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-transparent px-3 outline-emerald-500 dark:border-slate-700" /></label>
        <label className="text-xs font-semibold">Unit<select value={unit} onChange={event => setUnit(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900">{compatibleUnits(item.unit).map(value => <option key={value}>{value}</option>)}</select></label>
      </div>
      <label className="block text-xs font-semibold">Note <span className="font-normal text-slate-400">(optional)</span><textarea maxLength={1000} rows={2} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Used for dinner, or why it went to waste…" className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-transparent p-3 outline-emerald-500 dark:border-slate-700" /></label>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button disabled={busy || item.quantity <= 0} onClick={() => submit('consumed')} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"><FiCheckCircle />{busy ? 'Saving…' : 'Record as used'}</button>
        <button disabled={busy || item.quantity <= 0} onClick={() => submit('wasted')} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300"><FiTrash2 />Record as wasted</button>
      </div>
      {allowDelete && <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
        {confirmDelete ? <div className="flex flex-wrap items-center gap-3"><span className="text-xs text-rose-600">Delete this entry without a usage log?</span><button disabled={busy} onClick={() => submit('delete')} className="min-h-11 text-xs font-bold text-rose-600">Confirm delete</button><button disabled={busy} onClick={() => setConfirmDelete(false)} className="min-h-11 text-xs">Keep item</button></div> : <button disabled={busy} onClick={() => setConfirmDelete(true)} className="min-h-11 text-xs font-medium text-slate-500 underline underline-offset-4">Remove entry without logging</button>}
      </div>}
    </div>
  </Modal>;
}
