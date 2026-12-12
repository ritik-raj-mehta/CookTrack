import { useRef, useState } from 'react';
import { Modal } from 'antd';
import { AxiosError } from 'axios';
import { FiCopy, FiTrash2 } from 'react-icons/fi';
import type { RecipeMatch } from '../types/RecipeTypes';
import type { MealSlot, PlannedMeal } from '../types/MealPlanTypes';
import { dateLabel, shiftDate } from '../utils/mealDates';

export type MealDraft = { id: string; recipeId: string; date: string; slot: MealSlot; servings: number; version: number };
type Props = { week: string; version: number; recipes: RecipeMatch[]; meal?: PlannedMeal; date: string; slot: MealSlot; onClose: () => void; onSave: (draft: MealDraft) => Promise<void>; onCopy?: (draft: MealDraft) => Promise<void>; onRemove: (meal: PlannedMeal, version: number) => Promise<void> };
const field = 'mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-emerald-500 dark:border-slate-700 dark:bg-slate-900';
export default function MealEditor({ week, version, recipes, meal, date: initialDate, slot: initialSlot, onClose, onSave, onCopy, onRemove }: Props) {
  const [id] = useState(() => meal?.id || crypto.randomUUID());
  const [recipeId, setRecipeId] = useState(meal?.recipeId || recipes[0]?.id || '');
  const [date, setDate] = useState(meal?.date || initialDate);
  const [slot, setSlot] = useState<MealSlot>(meal?.slot || initialSlot);
  const [servings, setServings] = useState(meal?.servings || 2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const active = useRef(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (active.current) return;
    active.current = true; setBusy(true); setError('');
    try { if (removing && meal) await onRemove(meal, version); else await onSave({ id, recipeId, date, slot, servings, version }); }
    catch (failure) { setError(failure instanceof AxiosError ? failure.response?.data?.message || 'Could not save the meal. Try again.' : 'Could not save the meal.'); }
    finally { active.current = false; setBusy(false); }
  };
  const duplicateToSlot = async () => {
    if (!onCopy || !meal || active.current) return;
    active.current = true; setBusy(true); setError('');
    try { await onCopy({ id: crypto.randomUUID(), recipeId: meal.recipeId, date, slot, servings, version }); }
    catch (failure) { setError(failure instanceof AxiosError ? failure.response?.data?.message || 'Could not copy meal to that slot. Try a free slot.' : 'Could not copy meal.'); }
    finally { active.current = false; setBusy(false); }
  };
  return <Modal open title={removing ? 'Remove this planned meal?' : meal ? 'Make room for a change' : 'Something good to look forward to'} onCancel={() => { if (!busy) onClose(); }} centered footer={null} width={480} maskClosable={!busy} keyboard={!busy} closable={!busy} styles={{ body: { maxHeight: '76dvh', overflowY: 'auto' } }}>
    <form onSubmit={submit} className="space-y-5 pt-3">
      {removing ? <p className="rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">Remove {meal?.recipeName} from this week? Pantry quantities and existing shopping items stay unchanged.</p> : <>
        {meal ? <div className="rounded-xl bg-emerald-50 p-4 font-bold text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{meal.recipeName}<p className="mt-1 text-xs font-normal">This entry keeps the recipe version saved when it was planned.</p></div> : <label className="block text-xs font-semibold">Choose a recipe<select autoFocus required value={recipeId} onChange={event => setRecipeId(event.target.value)} className={field}><option value="" disabled>Select a recipe</option>{recipes.map(recipe => <option key={recipe.id} value={recipe.id}>{recipe.name}{recipe.isCustom ? ' · Saved recipe' : ''}</option>)}</select></label>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">Day<select value={date} onChange={event => setDate(event.target.value)} className={field}>{Array.from({ length: 7 }, (_, index) => shiftDate(week, index)).map(day => <option key={day} value={day}>{dateLabel(day, { weekday: 'short', month: 'short', day: 'numeric' })}</option>)}</select></label><label className="text-xs font-semibold">Meal<select value={slot} onChange={event => setSlot(event.target.value as MealSlot)} className={field}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option></select></label></div>
        <label className="block text-xs font-semibold">Servings<input type="number" required min={1} max={12} value={servings} onChange={event => setServings(Number(event.target.value))} className={field} /></label>
        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500 dark:bg-slate-800 dark:text-slate-400">Planning helps build your weekly list. Ingredients leave your pantry only after you record the meal as cooked.</p>
      </>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error} If the plan changed, close this form and refresh the week.</p>}
      <button disabled={busy || (!removing && !recipeId)} className={`min-h-12 w-full rounded-xl text-sm font-bold text-white disabled:opacity-50 cursor-pointer ${removing ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>{busy ? 'Saving…' : removing ? 'Remove from plan' : meal ? 'Save meal changes' : 'Add to our week'}</button>
      {meal && !removing && onCopy && (date !== meal.date || slot !== meal.slot) && (
        <button type="button" disabled={busy} onClick={duplicateToSlot} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300 cursor-pointer">
          <FiCopy />Copy to {dateLabel(date, { weekday: 'short', day: 'numeric' })} ({slot}) instead of moving
        </button>
      )}
      {meal && <button type="button" disabled={busy} onClick={() => setRemoving(!removing)} className="flex min-h-11 w-full items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 cursor-pointer">{removing ? 'Keep this meal' : <><FiTrash2 />Remove meal</>}</button>}
    </form>
  </Modal>;
}
