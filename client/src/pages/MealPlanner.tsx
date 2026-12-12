import { useEffect, useMemo, useRef, useState } from 'react';
import { AxiosError } from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiCheck, FiChevronLeft, FiChevronRight, FiEdit2, FiMoon, FiPlus, FiRefreshCw, FiShoppingBag, FiSun, FiSunset, FiUsers, FiX } from 'react-icons/fi';
import type { AppDispatch, RootState } from '../stores/store';
import type { WeeklyPlan, PlannedMeal, MealSlot } from '../types/MealPlanTypes';
import type { RecipeMatch } from '../types/RecipeTypes';
import type { ItemsTypes, ShoppingItem } from '../types/KitchenTypes';
import { applyRecipeConsumption, mergeRecipeShopping } from '../stores/slices/KitchenSlice';
import { calendarDate, mondayOf, shiftDate, dateLabel } from '../utils/mealDates';
import apiClient from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import RecipeArt from '../components/RecipeArt';
import RecipeDetails from '../components/RecipeDetails';
import MealEditor, { type MealDraft } from '../components/MealEditor';

const slots: { id: MealSlot; label: string; icon: typeof FiSun }[] = [{ id: 'breakfast', label: 'Breakfast', icon: FiSun }, { id: 'lunch', label: 'Lunch', icon: FiSunset }, { id: 'dinner', label: 'Dinner', icon: FiMoon }];
const number = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(value);
const message = (error: unknown) => error instanceof AxiosError ? error.response?.data?.message || 'Could not complete this action. Please try again.' : 'Could not complete this action.';
type Editor = { date: string; slot: MealSlot; version: number; meal?: PlannedMeal };

export default function MealPlanner() {
  const { kitchenId } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch<AppDispatch>();
  const [timeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [week, setWeek] = useState(() => mondayOf());
  const [day, setDay] = useState(() => calendarDate());
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [recipes, setRecipes] = useState<RecipeMatch[]>([]);
  const catalogue = useRef<{ kitchenId: string; recipes: RecipeMatch[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'cook' | 'shopping' | null>(null);
  const [actionError, setActionError] = useState('');
  const active = useRef(false);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    const list = catalogue.current?.kitchenId === kitchenId ? Promise.resolve(catalogue.current.recipes) : apiClient.get<{ data: RecipeMatch[] }>(`/api/kitchen/recipes/${kitchenId}`, { signal: controller.signal, params: { timeZone } }).then(response => response.data.data);
    Promise.all([apiClient.get<{ data: WeeklyPlan }>(`/api/kitchen/meal-plans/${kitchenId}/${week}`, { params: { timeZone }, signal: controller.signal }), list]).then(([response, entries]) => {
      if (controller.signal.aborted) return;
      setPlan(response.data.data); setRecipes(entries); catalogue.current = { kitchenId, recipes: entries }; setLoading(false);
    }).catch(failure => { if (!controller.signal.aborted) { setError(message(failure)); setLoading(false); } });
    return () => controller.abort();
  }, [kitchenId, week, timeZone, revision]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => shiftDate(week, index)), [week]);
  const mealMap = useMemo(() => new Map(plan?.meals.map(meal => [`${meal.date}:${meal.slot}`, meal]) || []), [plan]);
  const selected = plan?.meals.find(meal => meal.id === detailId);
  const shortages = plan?.summary.ingredients.filter(ingredient => ingredient.toBuyQuantity > 0) || [];
  const moveWeek = (offset: number) => { const next = shiftDate(week, offset); setLoading(true); setWeek(next); setDay(next); setDetailId(null); setNotice(''); };
  const refresh = () => { catalogue.current = null; setRevision(value => value + 1); };
  const saveMeal = async (draft: MealDraft) => {
    const path = `/api/kitchen/meal-plans/${kitchenId}/${week}/meals`;
    const response = editor?.meal ? await apiClient.patch(`${path}/${editor.meal.id}`, draft) : await apiClient.post(path, draft);
    setEditor(null); setNotice(response.data.message); setRevision(value => value + 1);
  };
  const copyMeal = async (draft: MealDraft) => {
    const path = `/api/kitchen/meal-plans/${kitchenId}/${week}/meals`;
    const response = await apiClient.post(path, draft);
    setEditor(null); setNotice(response.data.message); setRevision(value => value + 1);
  };
  const removeMeal = async (meal: PlannedMeal, version: number) => {
    const response = await apiClient.delete(`/api/kitchen/meal-plans/${kitchenId}/${week}/meals/${meal.id}`, { data: { version } });
    setEditor(null); setNotice(response.data.message); setRevision(value => value + 1);
  };
  const shop = async () => {
    if (!plan || active.current || loading) return;
    active.current = true; setBusy('shopping'); setActionError('');
    try {
      const response = await apiClient.post<{ data: ShoppingItem[]; message: string }>(`/api/kitchen/meal-plans/${kitchenId}/${week}/shopping`, { version: plan.version, timeZone });
      dispatch(mergeRecipeShopping(response.data.data)); setNotice(response.data.message); setRevision(value => value + 1);
    } catch (failure) { setActionError(message(failure)); setRevision(value => value + 1); }
    finally { active.current = false; setBusy(null); }
  };
  const cook = async () => {
    if (!selected || active.current || loading) return;
    active.current = true; setBusy('cook'); setActionError('');
    try {
      const response = await apiClient.post<{ data: { updatedItems: ItemsTypes[] }; message: string }>(`/api/kitchen/meal-plans/${kitchenId}/${week}/meals/${selected.id}/cook`, { timeZone, version: plan?.version });
      dispatch(applyRecipeConsumption(response.data.data.updatedItems)); setNotice(response.data.message); setDetailId(null); setRevision(value => value + 1);
    } catch (failure) { setActionError(message(failure)); setRevision(value => value + 1); }
    finally { active.current = false; setBusy(null); }
  };
  const showDetails = (meal: PlannedMeal) => { setDetailId(meal.id); setActionError(''); };
  const card = (date: string, slot: typeof slots[number]) => {
    const meal = mealMap.get(`${date}:${slot.id}`);
    return <div key={slot.id} className={`flex min-h-40 min-w-0 flex-col rounded-2xl xl:h-56 border p-3 transition-all duration-200 ${meal ? meal.status === 'cooked' ? 'border-emerald-200 bg-emerald-50/60 hover:shadow-md dark:border-emerald-900 dark:bg-emerald-950/20' : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900' : 'border-dashed border-slate-200 bg-slate-50/70 hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900/30'}`}>
      <div className="mb-2 flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><slot.icon />{slot.label}</span>{meal?.status === 'cooked' && <FiCheck className="shrink-0 text-emerald-600" />}</div>
      {meal ? <>
        {meal.currentMatch?.kind && <RecipeArt kind={meal.currentMatch.kind} className="mb-2 h-14 w-full rounded-xl object-cover" />}
        <button onClick={() => showDetails(meal)} className="line-clamp-2 min-h-9 shrink-0 text-left text-xs sm:text-sm font-bold leading-snug text-slate-800 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-300 cursor-pointer">{meal.recipeName}</button>
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400"><FiUsers />{meal.servings} {meal.servings === 1 ? 'serving' : 'servings'}</p>
        <div className="mt-auto flex items-center justify-between gap-1 pt-2"><span className={`text-[10px] font-semibold ${meal.status === 'cooked' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`}>{meal.status === 'cooked' ? 'Cooked' : 'Planned'}</span>{meal.status === 'planned' && <button aria-label={`Edit ${meal.recipeName} on ${date}`} onClick={() => setEditor({ date, slot: slot.id, meal, version: plan!.version })} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-emerald-700 dark:hover:bg-slate-800 cursor-pointer"><FiEdit2 /></button>}</div>
      </> : <button aria-label={`Plan ${slot.label.toLowerCase()} for ${date}`} onClick={() => setEditor({ date, slot: slot.id, version: plan?.version ?? 0 })} className="flex min-h-16 flex-1 items-center justify-center gap-2 text-xs font-semibold text-slate-400 transition hover:text-emerald-600 cursor-pointer"><FiPlus />Add meal</button>}
    </div>;
  };
  return <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
    <header className="flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-4 py-5 dark:border-slate-800 dark:bg-slate-900 sm:px-6 lg:px-8"><div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">A little thought for the week ahead</p><h1 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">Our weekly table</h1><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Good meals, fewer last-minute decisions.</p></div><div className="hidden md:block"><ThemeToggle /></div></header>
    <div className="mx-auto max-w-[1700px] space-y-6 px-4 py-5 pb-24 sm:px-6 md:pb-8 lg:px-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 p-5 text-white sm:p-7"><div aria-hidden className="absolute -right-8 -top-16 h-60 w-60 rounded-full border-[35px] border-white/5" /><div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-200"><FiCalendar />Make space for good food</span><h2 className="mt-3 text-2xl font-bold sm:text-3xl">A week worth looking forward to.</h2><p className="mt-2 max-w-xl text-xs leading-relaxed text-emerald-100/75">Plan your meals, check what you already have, and build one thoughtful shopping list. Cook when you’re ready.</p></div><Link to="/recipes" className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-bold hover:bg-white/20">Browse recipes<FiArrowRight /></Link></div><div className="relative mt-6 grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 pt-4">{[{ label: 'Meals to look forward to', value: plan?.summary.plannedMeals ?? 0 }, { label: 'Cooked this week', value: plan?.summary.cookedMeals ?? 0 }, { label: 'Ingredients to buy', value: shortages.length }].map(stat => <div key={stat.label} className="px-2 text-center"><p className="text-2xl font-bold">{loading ? '—' : stat.value}</p><p className="mt-1 text-[10px] leading-relaxed text-emerald-100/75 sm:text-xs">{stat.label}</p></div>)}</div></section>
      {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"><span>{notice}</span><button aria-label="Dismiss planner confirmation" onClick={() => setNotice('')} className="flex h-11 w-11 shrink-0 items-center justify-center"><FiX /></button></div>}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div className="flex items-center gap-2"><button aria-label="Previous week" disabled={Boolean(busy)} onClick={() => moveWeek(-7)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 cursor-pointer"><FiChevronLeft /></button><div className="min-w-0 px-1"><h2 className="text-sm font-bold sm:text-lg truncate">{dateLabel(week)} – {dateLabel(shiftDate(week, 6))}</h2><p className="mt-0.5 text-[10px] text-slate-400">{dateLabel(week, { year: 'numeric' })} · Monday to Sunday</p></div><button aria-label="Next week" disabled={Boolean(busy)} onClick={() => moveWeek(7)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 cursor-pointer"><FiChevronRight /></button></div><div className="flex flex-wrap gap-2"><button disabled={Boolean(busy)} onClick={() => { const current = mondayOf(); setWeek(current); setDay(calendarDate()); setRevision(value => value + 1); }} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 cursor-pointer">This week</button><button aria-label="Refresh weekly plan" disabled={loading || Boolean(busy)} onClick={refresh} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 cursor-pointer"><FiRefreshCw className={loading ? 'animate-spin' : ''} /></button><button disabled={loading || Boolean(error) || Boolean(busy)} onClick={() => setEditor({ date: day, slot: 'dinner', version: plan?.version ?? 0 })} className="flex flex-1 sm:flex-initial min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"><FiPlus />Plan a meal</button></div></div>
      {error ? <div role="alert" className="rounded-2xl bg-rose-50 p-5 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}<button onClick={refresh} className="ml-3 min-h-11 font-bold underline">Try again</button></div> : loading ? <div role="status" aria-label="Loading weekly plan" className="h-80 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800" /> : <>
        <section aria-label="Weekly meal schedule"><div className="xl:hidden"><div className="mb-4 flex gap-1 overflow-x-auto pb-2" aria-label="Choose a planning day">{days.map(date => <button key={date} aria-pressed={date === day} aria-label={dateLabel(date, { weekday: 'long', month: 'short', day: 'numeric' })} onClick={() => setDay(date)} className={`flex min-h-16 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs ${date === day ? 'bg-emerald-600 font-bold text-white' : 'border border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'}`}><span className="text-[10px]">{dateLabel(date, { weekday: 'short' })}</span><span className="text-base font-bold">{dateLabel(date, { day: 'numeric' })}</span></button>)}</div><h3 className="mb-3 text-sm font-bold">{dateLabel(day, { weekday: 'long', month: 'short', day: 'numeric' })}</h3><div className="grid gap-3 md:grid-cols-3">{slots.map(slot => card(day, slot))}</div></div><div className="hidden overflow-x-auto xl:block"><div className="grid min-w-[980px] grid-cols-7 gap-3">{days.map(date => <div key={date} className="min-w-0 space-y-3"><div className={`rounded-xl p-3 text-center ${date === calendarDate() ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}><p className="text-[10px] font-bold uppercase tracking-wider">{dateLabel(date, { weekday: 'short' })}</p><p className="mt-1 text-lg font-bold">{dateLabel(date, { day: 'numeric' })}</p></div>{slots.map(slot => card(date, slot))}</div>)}</div></div></section>
        {plan?.meals.length === 0 && <p className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-4 text-center text-xs leading-relaxed text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-300">A fresh week, a blank table. Start with one meal you’re looking forward to.</p>}
        <section aria-labelledby="weekly-list-title" className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:p-5"><div><span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">One week. One thoughtful list.</span><h2 id="weekly-list-title" className="mt-1 text-lg font-bold">What our week needs</h2><p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-400">Pantry quantities are shared across meals in date order. Stock expiring before a planned meal is excluded. Pending purchases count once.</p></div><button disabled={Boolean(busy) || !plan?.summary.plannedMeals} onClick={shop} className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white disabled:opacity-50"><FiShoppingBag />{busy === 'shopping' ? 'Building list…' : 'Build weekly shopping list'}</button></div>
          {actionError && !selected && <p role="alert" className="m-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{actionError}</p>}
          {!plan?.summary.ingredients.length ? <p className="p-6 text-center text-xs text-slate-400">Add a meal to see its weekly ingredient requirements here.</p> : <div className="divide-y divide-slate-100 px-4 dark:divide-slate-800 sm:px-5">{plan.summary.ingredients.map(ingredient => <div key={`${ingredient.id}:${ingredient.unit}`} className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"><div className="min-w-0"><h3 className="text-sm font-bold">{ingredient.name}<span className="ml-2 text-xs font-normal text-slate-400">{number(ingredient.requiredQuantity)} {ingredient.unit} needed</span></h3><p className="mt-1 text-[11px] leading-relaxed text-slate-400">Pantry covers {number(ingredient.pantryQuantity)} · Pending list covers {number(ingredient.pendingQuantity)} {ingredient.unit}</p></div><span className={`w-fit shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold ${ingredient.toBuyQuantity > 0 ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'}`}>{ingredient.toBuyQuantity > 0 ? `Buy ${number(ingredient.toBuyQuantity)} ${ingredient.unit}` : 'Covered for the week'}</span></div>)}</div>}
          <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5"><Link to="/additemstoshoppingcart" className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">Open market list<FiArrowRight /></Link></div>
        </section>
      </>}
    </div>
    {editor && <MealEditor key={editor.meal?.id || `${editor.date}:${editor.slot}`} week={week} version={editor.version} recipes={recipes} meal={editor.meal} date={editor.date} slot={editor.slot} onClose={() => setEditor(null)} onSave={saveMeal} onCopy={copyMeal} onRemove={removeMeal} />}
    {selected && <RecipeDetails key={selected.id} recipe={selected.currentMatch} busy={busy} refreshing={loading} error={actionError} notice={selected.status === 'cooked' ? 'This meal is already recorded. Its ingredients will not be deducted again.' : `${dateLabel(selected.date, { weekday: 'long', month: 'short', day: 'numeric' })} · ${selected.slot}`} retryRecording={false} cooked={selected.status === 'cooked'} hideShopping onClose={() => { if (!active.current) setDetailId(null); }} onCook={cook} onShop={() => {}} />}
  </div>;
}
