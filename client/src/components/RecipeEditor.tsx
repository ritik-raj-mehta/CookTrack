import { useRef, useState } from 'react';
import { Modal } from 'antd';
import { AxiosError } from 'axios';
import { FiPlus, FiTrash2 } from 'react-icons/fi';
import apiClient from '../services/api';
import type { RecipeMatch } from '../types/RecipeTypes';

type Props = { kitchenId: string; initial?: RecipeMatch; edit?: boolean; options: { name: string; unit: string }[]; onClose: () => void; onSaved: (message: string) => void };
const field = 'mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-transparent px-3 text-sm outline-emerald-500 dark:border-slate-700';
export default function RecipeEditor({ kitchenId, initial, edit = false, options, onClose, onSaved }: Props) {
  const [name, setName] = useState(initial?.name || '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle || '');
  const [minutes, setMinutes] = useState(initial?.minutes || 20);
  const [servings, setServings] = useState(initial?.baseServings || 2);
  const [kind, setKind] = useState<RecipeMatch['kind']>(initial?.kind || 'bowl');
  const [rows, setRows] = useState(() => initial ? initial.ingredients.map(row => ({ key: crypto.randomUUID(), name: row.name, quantity: String(row.baseQuantity), unit: row.unit })) : [{ key: crypto.randomUUID(), name: '', quantity: '1', unit: 'grams' }]);
  const [steps, setSteps] = useState(initial?.steps.join('\n') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (saving.current) return;
    const parsedRows = rows.map(({ name: rowName, quantity, unit }) => ({ name: rowName, quantity: Number(quantity), unit }));
    if (parsedRows.some(r => !Number.isFinite(r.quantity) || r.quantity <= 0)) {
      setError('Each ingredient quantity must be greater than zero.');
      return;
    }
    saving.current = true; setBusy(true); setError('');
    try {
      const payload = { name, subtitle, minutes, servings, kind, version: initial?.version, ingredients: parsedRows, steps: steps.split('\n').map(step => step.trim()).filter(Boolean) };
      const response = edit && initial ? await apiClient.put(`/api/kitchen/saved-recipes/${kitchenId}/${initial.id}`, payload) : await apiClient.post(`/api/kitchen/saved-recipes/${kitchenId}`, payload);
      onSaved(response.data.message);
    } catch (failure) { setError(failure instanceof AxiosError ? failure.response?.data?.message || 'Could not save your recipe. Try again.' : 'Could not save your recipe.'); }
    finally { saving.current = false; setBusy(false); }
  };
  return <Modal open title={edit ? 'Edit your kitchen recipe' : 'A recipe worth keeping'} onCancel={() => { if (!busy) onClose(); }} footer={null} centered width={720} maskClosable={!busy} keyboard={!busy} closable={!busy} styles={{ body: { maxHeight: '78dvh', overflowY: 'auto' } }}>
    <form onSubmit={save} className="space-y-5 pt-3">
      <p className="rounded-xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">Save a household favourite with exact quantities. Everyone in your kitchen can plan and cook it. Existing planned meals keep their saved version when you edit.</p>
      <label className="block text-xs font-semibold">Recipe name<input autoFocus required maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Mum’s Sunday dal" className={field} /></label>
      <label className="block text-xs font-semibold">A little description <span className="font-normal text-slate-400">(optional)</span><input maxLength={180} value={subtitle} onChange={event => setSubtitle(event.target.value)} placeholder="What makes this one special?" className={field} /></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold">Cooking time (minutes)<input type="number" required min={1} max={240} value={minutes} onChange={event => setMinutes(Number(event.target.value))} className={field} /></label><label className="text-xs font-semibold">Base servings<input type="number" required min={1} max={12} value={servings} onChange={event => setServings(Number(event.target.value))} className={field} /></label></div>
      <fieldset className="space-y-3"><legend className="mb-2 text-sm font-bold">Ingredients for {servings} servings</legend><datalist id="recipe-ingredient-names">{options.map(option => <option key={option.name} value={option.name}>{option.unit}</option>)}</datalist>
        {rows.map((row, index) => <div key={row.key} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><div className="flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Ingredient {index + 1}</span><button type="button" aria-label={`Remove ingredient ${index + 1}`} disabled={rows.length === 1 || busy} onClick={() => setRows(previous => previous.filter(item => item.key !== row.key))} className="flex h-11 w-11 items-center justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30"><FiTrash2 /></button></div>
          <label className="block text-xs font-medium">Name<input list="recipe-ingredient-names" required maxLength={100} value={row.name} placeholder="Choose a suggestion or type your own" onChange={event => { const name = event.target.value; const known = options.find(option => option.name.toLowerCase() === name.toLowerCase()); setRows(previous => previous.map(item => item.key === row.key ? { ...item, name, unit: known?.unit || item.unit } : item)); }} className={field} /></label>
          <div className="mt-3 grid grid-cols-2 gap-3"><label className="text-xs font-medium">Quantity<input required type="number" min="0.001" max="100000" step="any" value={row.quantity} onChange={event => setRows(previous => previous.map(item => item.key === row.key ? { ...item, quantity: event.target.value } : item))} className={field} /></label><label className="text-xs font-medium">Unit<select value={row.unit} onChange={event => setRows(previous => previous.map(item => item.key === row.key ? { ...item, unit: event.target.value } : item))} className={`${field} bg-white dark:bg-slate-900`}>{['grams', 'kg', 'ml', 'liters', 'Pieces', 'cups', 'cans', 'bottles', 'package'].map(unit => <option key={unit}>{unit}</option>)}</select></label></div>
        </div>)}
        <button type="button" disabled={rows.length >= 20 || busy} onClick={() => setRows(previous => [...previous, { key: crypto.randomUUID(), name: '', quantity: '1', unit: 'grams' }])} className="flex min-h-11 items-center gap-2 text-xs font-bold text-emerald-700 disabled:opacity-40 dark:text-emerald-400"><FiPlus />Add ingredient</button>
      </fieldset>
      <label className="block text-xs font-semibold">Cooking steps <span className="font-normal text-slate-400">· one step per line, up to 15</span><textarea required rows={5} value={steps} maxLength={15000} onChange={event => setSteps(event.target.value)} placeholder={'Prepare the ingredients.\nCook gently until ready.\nServe and enjoy.'} className={`${field} py-3 leading-relaxed`} /></label>
      <label className="block text-xs font-semibold">Recipe illustration<select value={kind} onChange={event => setKind(event.target.value as RecipeMatch['kind'])} className={`${field} bg-white dark:bg-slate-900`}>{['bowl', 'salad', 'skillet', 'pasta', 'oats', 'paneer', 'chickpea'].map(value => <option key={value}>{value}</option>)}</select></label>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
      <button disabled={busy} className="min-h-12 w-full rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">{busy ? 'Saving recipe…' : edit ? 'Save changes' : 'Save to our recipes'}</button>
    </form>
  </Modal>;
}
