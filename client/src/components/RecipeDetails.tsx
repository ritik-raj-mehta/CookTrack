import { useState } from 'react';
import { Modal } from 'antd';
import { FiArrowLeft, FiCheck, FiCheckCircle, FiClock, FiShoppingBag, FiUsers } from 'react-icons/fi';
import type { RecipeMatch } from '../types/RecipeTypes';
import RecipeArt from './RecipeArt';

const quantityLabel = (quantity: number, unit: string) => `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(quantity)} ${unit}`;

type Props = {
  recipe: RecipeMatch;
  busy: 'cook' | 'shopping' | null;
  refreshing: boolean;
  error: string;
  notice: string;
  retryRecording: boolean;
  onClose: () => void;
  onCook: () => void;
  onShop: () => void;
  cooked?: boolean;
  hideShopping?: boolean;
  onCustomize?: () => void;
  customizeLabel?: string;
};

export default function RecipeDetails({ recipe, busy, refreshing, error, notice, retryRecording, onClose, onCook, onShop, cooked = false, hideShopping = false, onCustomize, customizeLabel }: Props) {
  const [confirming, setConfirming] = useState(false);
  const disabled = Boolean(busy) || refreshing;
  return <Modal open title={confirming ? 'Record this meal?' : recipe.name} onCancel={onClose} footer={null} centered width={680} maskClosable={!busy} keyboard={!busy} closable={!busy} styles={{ body: { maxHeight: '76dvh', overflowY: 'auto', overscrollBehavior: 'contain' } }}>
    <div className="space-y-5 pt-3">
      {confirming ? <>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
          <FiCheckCircle className="mb-3 text-2xl text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{recipe.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Confirm after cooking. We’ll deduct the ingredients for {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'} and record the usage in Kitchen Insights.</p>
        </div>
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">What will leave your pantry</h4>
          {recipe.ingredients.flatMap(ingredient => ingredient.allocations).map(allocation => <div key={allocation.itemId} className="flex items-start justify-between gap-3 border-b border-slate-100 py-2.5 text-xs dark:border-slate-800"><span className="min-w-0 break-words font-medium">{allocation.productName}<span className="mt-1 block text-[10px] font-normal text-slate-400">{allocation.expiryDate ? `Expiry: ${allocation.expiryDate}` : 'No expiry date set'}</span></span><span className="shrink-0 font-semibold">{quantityLabel(allocation.quantity, allocation.unit)}</span></div>)}
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">We use the earliest-expiring stock first. Everything is rechecked before saving; ingredients past their recorded expiry are excluded.</p>
      </> : <>
        <RecipeArt kind={recipe.kind} className="max-h-48 w-full rounded-2xl object-cover" />
        <div><p className="text-sm text-slate-500 dark:text-slate-400">{recipe.subtitle}</p><div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300"><span className="inline-flex items-center gap-1.5"><FiClock />{recipe.minutes} min</span><span className="inline-flex items-center gap-1.5"><FiUsers />{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span><span className="text-emerald-700 dark:text-emerald-400">{recipe.canCook ? 'Your pantry covers every ingredient' : `${recipe.matchPercentage}% pantry match`}</span></div></div>
        <section aria-labelledby="recipe-ingredients-title">
          <h3 id="recipe-ingredients-title" className="mb-3 text-sm font-bold">Your ingredients <span className="font-normal text-slate-400">· scaled to {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span></h3>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-700">
            {recipe.ingredients.map(ingredient => <li key={ingredient.id} className="py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${ingredient.missingQuantity === 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'}`}>
                    {ingredient.missingQuantity === 0 ? <FiCheck size={12} /> : <span className="text-xs">+</span>}
                  </span>
                  <span className="min-w-0 break-words text-xs font-bold">{ingredient.name}</span>
                </div>
                <span className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold ${ingredient.missingQuantity === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                  {ingredient.missingQuantity === 0 ? 'In pantry' : `Buy ${quantityLabel(ingredient.missingQuantity, ingredient.unit)}`}
                </span>
              </div>
              <p className="ml-7 mt-1 text-[11px] leading-relaxed text-slate-400">Need {quantityLabel(ingredient.requiredQuantity, ingredient.unit)} · Have {quantityLabel(ingredient.availableQuantity, ingredient.unit)}</p>
              {ingredient.usesExpiringSoon && <p className="ml-7 mt-1.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">Uses stock expiring within 3 days</p>}
              {ingredient.unitMismatch && ingredient.missingQuantity > 0 && <p className="ml-7 mt-1.5 text-[10px] leading-relaxed text-amber-700 dark:text-amber-400">A matching pantry entry uses a different measure. Check its unit; we don’t guess conversions between pieces, cups, and weight.</p>}
            </li>)}
          </ul>
        </section>
        <section aria-labelledby="recipe-method-title"><h3 id="recipe-method-title" className="mb-3 text-sm font-bold">Let’s make it</h3><ol className="space-y-4">{recipe.steps.map((step, index) => <li key={step} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">{index + 1}</span><p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{step}</p></li>)}</ol></section>
        <p className="rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">Missing something you already own? Check its name and measurement in Pantry. Water is not tracked. Cooking times are estimates and can vary with your ingredients and equipment.</p>
      </>}
      {onCustomize && !confirming && <button disabled={disabled} onClick={onCustomize} className="min-h-11 text-xs font-bold text-emerald-700 underline underline-offset-4 dark:text-emerald-400">{customizeLabel || 'Save your own version'}</button>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
      {refreshing && <p role="status" className="text-xs text-slate-400">Refreshing ingredient availability…</p>}
      <div className="sticky bottom-0 grid grid-cols-1 gap-2 border-t border-slate-100 bg-white pt-4 pb-1 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
        {confirming ? <><button disabled={disabled} onClick={() => setConfirming(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold disabled:opacity-50 dark:border-slate-700"><FiArrowLeft />Back to recipe</button><button disabled={disabled || cooked || (!recipe.canCook && !retryRecording)} onClick={onCook} className="min-h-12 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50">{busy === 'cook' ? 'Recording meal…' : retryRecording && error ? 'Retry this recording' : 'Confirm & update pantry'}</button></> : <><button disabled={disabled || (!hideShopping && recipe.missingCount === 0)} onClick={hideShopping ? onClose : onShop} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"><FiShoppingBag />{hideShopping ? 'Back to weekly plan' : busy === 'shopping' ? 'Updating list…' : 'Add missing to list'}</button><button disabled={disabled || cooked || !recipe.canCook} onClick={() => setConfirming(true)} className="min-h-12 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50">{cooked ? 'Recorded as cooked' : 'I cooked this'}</button></>}
      </div>
    </div>
  </Modal>;
}
