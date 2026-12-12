import { useEffect, useMemo, useRef, useState } from 'react';
import { AxiosError } from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCheck, FiClock, FiFilter, FiMinus, FiPlus, FiRefreshCw, FiSearch, FiUsers, FiX } from 'react-icons/fi';
import { LuChefHat } from 'react-icons/lu';
import type { AppDispatch, RootState } from '../stores/store';
import type { RecipeMatch } from '../types/RecipeTypes';
import type { ItemsTypes, ShoppingItem } from '../types/KitchenTypes';
import { applyRecipeConsumption, mergeRecipeShopping } from '../stores/slices/KitchenSlice';
import apiClient from '../services/api';
import RecipeArt from '../components/RecipeArt';
import RecipeDetails from '../components/RecipeDetails';
import RecipeEditor from '../components/RecipeEditor';
import ThemeToggle from '../components/ThemeToggle';

const errorMessage = (error: unknown, fallback: string) => error instanceof AxiosError ? error.response?.data?.message || fallback : fallback;
type Filter = 'all' | 'ready' | 'almost' | 'saved';

export default function Recipes() {
  const { kitchenId, userId, role } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch<AppDispatch>();
  const [timeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [servings, setServings] = useState(2);
  const [recipeEditor, setRecipeEditor] = useState<{ initial?: RecipeMatch; edit: boolean } | null>(null);
  const [ingredientOptions, setIngredientOptions] = useState<{ name: string; unit: string }[]>([]);
  const [recipes, setRecipes] = useState<RecipeMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [noticeTarget, setNoticeTarget] = useState('/additemstoshoppingcart');
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [maxTime, setMaxTime] = useState(0);
  const [sort, setSort] = useState('recommended');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'cook' | 'shopping' | null>(null);
  const request = useRef<{ key: string; id: string } | null>(null);
  const actionInFlight = useRef(false);

  useEffect(() => {
    if (!kitchenId) return;
    const controller = new AbortController();
    setLoading(true); setLoadError('');
    apiClient.get<{ data: RecipeMatch[]; ingredientOptions: { name: string; unit: string }[] }>(`/api/kitchen/recipes/${kitchenId}`, { params: { servings, timeZone }, signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) { setRecipes(response.data.data); setIngredientOptions(response.data.ingredientOptions || []); setLoading(false); }
    }).catch(error => {
      if (!controller.signal.aborted) { setLoadError(errorMessage(error, 'Could not match recipes to your pantry. Please try again.')); setLoading(false); }
    });
    return () => controller.abort();
  }, [kitchenId, servings, timeZone, revision]);

  const selected = recipes.find(recipe => recipe.id === selectedId);
  const readyCount = recipes.filter(recipe => recipe.canCook).length;
  const almostCount = recipes.filter(recipe => recipe.missingCount > 0 && recipe.missingCount <= 2).length;
  const expiryCount = recipes.filter(recipe => recipe.expiringIngredientCount > 0).length;
  const visible = useMemo(() => {
    const query = search.toLowerCase().trim();
    const matching = recipes.filter(recipe => (!maxTime || recipe.minutes <= maxTime)
      && (filter === 'all' || (filter === 'saved' ? recipe.isCustom : filter === 'ready' ? recipe.canCook : recipe.missingCount > 0 && recipe.missingCount <= 2))
      && (!query || `${recipe.name} ${recipe.ingredients.map(ingredient => ingredient.name).join(' ')}`.toLowerCase().includes(query)));
    if (sort === 'expiry') matching.sort((a, b) => b.expiringIngredientCount - a.expiringIngredientCount || Number(b.canCook) - Number(a.canCook) || b.matchPercentage - a.matchPercentage);
    if (sort === 'quickest') matching.sort((a, b) => a.minutes - b.minutes || b.matchPercentage - a.matchPercentage);
    return matching;
  }, [recipes, search, maxTime, filter, sort]);

  const openRecipe = (recipe: RecipeMatch) => { setSelectedId(recipe.id); setActionError(''); setActionNotice(''); request.current = null; };
  const closeRecipe = () => { if (!actionInFlight.current) { setSelectedId(null); setActionError(''); } };
  const recordMeal = async () => {
    if (!selected || loading || actionInFlight.current) return;
    const key = `${kitchenId}:${selected.id}:${selected.servings}`;
    if (!selected.canCook && request.current?.key !== key) return;
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    actionInFlight.current = true; setBusy('cook'); setActionError('');
    try {
      const response = await apiClient.post<{ data: { updatedItems: ItemsTypes[] }; message: string }>(`/api/kitchen/recipes/${kitchenId}/${selected.id}/cook`, { servings: selected.servings, timeZone, requestId: request.current.id });
      dispatch(applyRecipeConsumption(response.data.data.updatedItems));
      setNotice(response.data.message); setNoticeTarget('/kitchenitems'); setSelectedId(null); request.current = null;
      setRevision(value => value + 1);
    } catch (error) {
      setActionError(errorMessage(error, 'Could not confirm the meal. Retry this recording to check its status safely.'));
      setRevision(value => value + 1);
    } finally { actionInFlight.current = false; setBusy(null); }
  };
  const addMissing = async () => {
    if (!selected || loading || actionInFlight.current) return;
    actionInFlight.current = true; setBusy('shopping'); setActionError('');
    try {
      const response = await apiClient.post<{ data: ShoppingItem[]; message: string }>(`/api/kitchen/recipes/${kitchenId}/${selected.id}/shopping`, { servings: selected.servings, timeZone });
      dispatch(mergeRecipeShopping(response.data.data)); setNotice(response.data.message); setActionNotice(response.data.message); setNoticeTarget('/additemstoshoppingcart');
      setRevision(value => value + 1);
    } catch (error) { setActionError(errorMessage(error, 'Could not update the shopping list. Please try again.')); }
    finally { actionInFlight.current = false; setBusy(null); }
  };

  return <div className="min-h-screen w-full bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
    <header className="flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-4 py-5 dark:border-slate-800 dark:bg-slate-900 sm:px-6 lg:px-8">
      <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">From your pantry, to your plate</p><h1 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">What can I cook?</h1><p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">Thoughtful meals made from what’s already in your kitchen.</p></div>
      <div className="hidden shrink-0 md:block"><ThemeToggle /></div>
    </header>
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 py-5 pb-24 sm:px-6 md:pb-8 lg:px-8 lg:py-7">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-12 -top-20 h-80 w-80 rounded-full border-[55px] border-white/5" />
        <div className="relative grid items-center gap-4 p-5 sm:p-7 lg:grid-cols-[1fr_260px] lg:gap-8 lg:p-8">
          <div><span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-white/5 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-emerald-200"><LuChefHat className="text-sm" />Your pantry is the starting point</span><h2 className="mt-4 max-w-lg text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Less guessing.<br />More good food.</h2><p className="mt-3 max-w-lg text-xs leading-relaxed text-emerald-100/75 sm:text-sm">Discover a small collection of everyday recipes, matched to your quantities. Give ingredients nearing expiry a delicious next chapter.</p></div>
          <div className="hidden rotate-[-8deg] lg:block"><RecipeArt kind="bowl" className="w-full rounded-[50%] shadow-xl shadow-emerald-950/30" /></div>
        </div>
        <div className="relative grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/10 px-2 py-4 sm:px-5">
          {[{ label: 'Ready to cook', count: readyCount }, { label: 'Just 1–2 things away', count: almostCount }, { label: 'Use expiring stock', count: expiryCount }].map(stat => <div key={stat.label} className="px-1 text-center sm:px-3"><p className="text-2xl font-bold">{loading ? '—' : stat.count}</p><p className="mt-1 text-[10px] leading-relaxed text-emerald-100/75 sm:text-xs">{stat.label}</p></div>)}
        </div>
      </section>
      {notice && <div role="status" className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950/30"><div className="flex gap-2.5 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300"><FiCheck className="mt-0.5 shrink-0" /><span>{notice} <Link to={noticeTarget} className="font-bold underline underline-offset-2">{noticeTarget === "/kitchenitems" ? "View pantry" : noticeTarget === "/recipes" ? "Our recipes" : "View market list"}</Link></span></div><button onClick={() => setNotice('')} aria-label="Dismiss recipe confirmation" className="shrink-0 p-2 text-emerald-600"><FiX /></button></div>}
      <div className="flex flex-wrap items-center justify-between gap-3"><Link to="/meal-planner" className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">Plan your week<FiArrowRight /></Link><button disabled={loading} onClick={() => setRecipeEditor({ edit: false })} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white disabled:opacity-50"><FiPlus />Save a family recipe</button></div>
      <section aria-label="Recipe filters" className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-2">{([{ value: 'all', label: 'All recipes', count: recipes.length }, { value: 'ready', label: 'Ready to cook', count: readyCount }, { value: 'almost', label: 'Almost there', count: almostCount }, { value: 'saved', label: 'Our recipes', count: recipes.filter(recipe => recipe.isCustom).length }] as const).map(option => <button key={option.value} onClick={() => setFilter(option.value)} aria-pressed={filter === option.value} className={`min-h-11 rounded-xl border px-3 text-xs font-semibold transition ${filter === option.value ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 text-slate-500 hover:border-emerald-300 dark:border-slate-700 dark:text-slate-400'}`}>{option.label}<span className="ml-2 opacity-60">{option.count}</span></button>)}</div>
          <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl bg-slate-50 p-2 dark:bg-slate-800"><span className="flex items-center gap-2 pl-1 text-xs font-semibold"><FiUsers className="text-slate-400" />Servings</span><div className="flex items-center gap-2"><button aria-label="Fewer servings" disabled={servings <= 1 || Boolean(busy)} onClick={() => { setLoading(true); setServings(value => value - 1); }} className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-slate-600 shadow-xs disabled:opacity-30 dark:bg-slate-700 dark:text-slate-200"><FiMinus /></button><output aria-live="polite" aria-label="Number of servings" className="w-6 text-center text-sm font-bold">{servings}</output><button aria-label="More servings" disabled={servings >= 12 || Boolean(busy)} onClick={() => { setLoading(true); setServings(value => value + 1); }} className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-slate-600 shadow-xs disabled:opacity-30 dark:bg-slate-700 dark:text-slate-200"><FiPlus /></button></div></div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_200px]">
          <label className="relative block sm:col-span-2 xl:col-span-1"><FiSearch className="pointer-events-none absolute left-3 top-3.5 text-slate-400" /><input aria-label="Search recipes or ingredients" placeholder="Search a recipe or ingredient…" value={search} onChange={event => setSearch(event.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-transparent pr-3 pl-10 text-xs outline-emerald-500 dark:border-slate-700" /></label>
          <label className="sr-only" htmlFor="recipe-time">Maximum cooking time</label><select id="recipe-time" value={maxTime} onChange={event => setMaxTime(Number(event.target.value))} className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"><option value="0">Any cooking time</option><option value="15">15 minutes or less</option><option value="20">20 minutes or less</option><option value="30">30 minutes or less</option></select>
          <label className="sr-only" htmlFor="recipe-sort">Sort recipes</label><select id="recipe-sort" value={sort} onChange={event => setSort(event.target.value)} className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"><option value="recommended">Best pantry match</option><option value="expiry">Use expiring food first</option><option value="quickest">Quickest meals first</option></select>
        </div>
      </section>
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">A little inspiration for today</h2><p className="mt-1 text-[11px] text-slate-400">{loading ? 'Checking your pantry…' : `${visible.length} ${visible.length === 1 ? 'recipe' : 'recipes'} · quantities for ${servings} ${servings === 1 ? 'serving' : 'servings'}`}</p></div><button aria-label="Refresh pantry" disabled={loading || Boolean(busy)} onClick={() => setRevision(value => value + 1)} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"><FiRefreshCw className={loading ? 'animate-spin' : ''} /><span className="hidden sm:inline">Refresh pantry</span></button></div>
      {loadError ? <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 dark:border-rose-900 dark:bg-rose-950/30"><p className="text-sm text-rose-700 dark:text-rose-300">{loadError}</p><button onClick={() => setRevision(value => value + 1)} className="mt-3 min-h-11 text-xs font-bold text-rose-700 underline dark:text-rose-300">Try again</button></div> : loading ? <div role="status" aria-label="Matching recipes" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map(id => <div key={id} className="h-80 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800" />)}</div> : visible.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900"><FiFilter className="mx-auto mb-3 text-3xl text-emerald-500" /><h3 className="text-base font-bold">A different starting point?</h3><p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">No recipes fit these filters. Try fewer servings, add pantry ingredients, or explore the full collection.</p><button onClick={() => { setFilter('all'); setSearch(''); setMaxTime(0); }} className="mt-4 min-h-11 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white">Show all recipes</button><Link to="/additemstokitchen" className="ml-4 inline-flex min-h-11 items-center text-xs font-bold text-emerald-700 dark:text-emerald-400">Restock pantry</Link></div> : <div className="stagger-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{visible.map(recipe => <article key={recipe.id} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:shadow-black/10">
        <div className="relative"><RecipeArt kind={recipe.kind} className="h-40 w-full object-cover" /><span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-xs">{recipe.tag}</span>{recipe.canCook && <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-bold text-white"><FiCheck />Ready to cook</span>}</div>
        <div className="flex flex-1 flex-col p-4 sm:p-5"><div className="mb-2 flex items-center gap-3 text-[10px] font-medium text-slate-400"><span className="inline-flex items-center gap-1"><FiClock />{recipe.minutes} min</span><span className="inline-flex items-center gap-1"><FiUsers />{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span></div><h3 className="text-lg font-bold leading-snug tracking-tight">{recipe.name}</h3><p className="mt-1.5 min-h-9 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{recipe.subtitle}</p>
          <div className="mt-5"><div className="mb-2 flex items-center justify-between text-[11px]"><span className="font-semibold text-emerald-700 dark:text-emerald-400">{recipe.matchPercentage}% pantry match</span><span className="text-slate-400">{recipe.missingCount === 0 ? 'All ingredients covered' : `${recipe.missingCount} ${recipe.missingCount === 1 ? 'ingredient' : 'ingredients'} to buy`}</span></div><div role="meter" aria-label={`${recipe.name} pantry match`} aria-valuenow={recipe.matchPercentage} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${recipe.matchPercentage}%` }} /></div></div>
          <div className="mt-3 min-h-6 text-[10px] font-medium">{recipe.expiringIngredientCount > 0 ? <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />A good home for expiring ingredients</span> : <span className="text-slate-400">A fresh idea for your everyday pantry</span>}</div>
          <button onClick={() => openRecipe(recipe)} className="mt-3 flex min-h-11 w-full items-center justify-between rounded-xl bg-slate-50 px-3 text-xs font-bold text-slate-700 transition group-hover:bg-emerald-50 group-hover:text-emerald-800 dark:bg-slate-800 dark:text-slate-200 dark:group-hover:bg-emerald-950/50 dark:group-hover:text-emerald-300">View recipe<FiArrowRight /></button>
        </div>
      </article>)}</div>}
      <p className="pb-3 text-center text-[11px] leading-relaxed text-slate-400">Matched to usable pantry quantities. Expired entries are excluded; undated entries are included. <Link to="/kitchenitems" className="font-semibold text-emerald-700 dark:text-emerald-400">Keep your pantry up to date <FiArrowRight className="inline" /></Link></p>
    </div>
    {selected && <RecipeDetails key={selected.id} recipe={selected} busy={busy} refreshing={loading || Boolean(loadError)} error={actionError} notice={actionNotice} retryRecording={request.current?.key === `${kitchenId}:${selected.id}:${selected.servings}`} onClose={closeRecipe} onCook={recordMeal} onShop={addMissing} onCustomize={() => { setRecipeEditor({ initial: selected, edit: Boolean(selected.isCustom && (selected.createdBy === userId || ['KitchenAdmin', 'SuperAdmin'].includes(role))) }); setSelectedId(null); }} customizeLabel={selected.isCustom && (selected.createdBy === userId || ['KitchenAdmin', 'SuperAdmin'].includes(role)) ? 'Edit saved recipe' : 'Save your own version'} />}
    {recipeEditor && <RecipeEditor kitchenId={kitchenId} initial={recipeEditor.initial} edit={recipeEditor.edit} options={ingredientOptions} onClose={() => setRecipeEditor(null)} onSaved={text => { setRecipeEditor(null); setNotice(text); setNoticeTarget('/recipes'); setFilter('saved'); setRevision(value => value + 1); }} />}
  </div>;
}
