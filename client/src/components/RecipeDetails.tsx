import { useEffect, useState } from 'react';
import { Modal } from 'antd';
import { FiArrowLeft, FiArrowRight, FiCheck, FiCheckCircle, FiClock, FiPause, FiPlay, FiRotateCcw, FiShoppingBag, FiUsers } from 'react-icons/fi';
import { LuChefHat } from 'react-icons/lu';
import type { RecipeMatch } from '../types/RecipeTypes';
import RecipeArt from './RecipeArt';

const quantityLabel = (quantity: number, unit: string) => `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(quantity)} ${unit}`;

const formatTimer = (totalSeconds: number) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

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
  const [cookMode, setCookMode] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [preppedIngredients, setPreppedIngredients] = useState<string[]>([]);

  // Built-in kitchen timer
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerDone, setTimerDone] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds(prev => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerDone(true);
          try {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.value = 660;
              gain.gain.value = 0.08;
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.35);
            }
          } catch {
            // Audio chime is purely optional
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const togglePrepped = (id: string) => {
    setPreppedIngredients(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const toggleStepDone = (idx: number) => {
    setCompletedSteps(prev => prev.includes(idx) ? prev.filter(item => item !== idx) : [...prev, idx]);
  };

  const setPresetTimer = (minutes: number) => {
    setTimerRunning(false);
    setTimerDone(false);
    setTimerSeconds(minutes * 60);
  };

  const disabled = Boolean(busy) || refreshing;
  const totalSteps = Math.max(recipe.steps.length, 1);
  const stepProgress = Math.round(((completedSteps.length) / totalSteps) * 100);

  return <Modal open title={confirming ? 'Record this meal?' : cookMode ? `Cooking: ${recipe.name}` : recipe.name} onCancel={onClose} footer={null} centered width={680} maskClosable={!busy} keyboard={!busy} closable={!busy} styles={{ body: { maxHeight: '78dvh', overflowY: 'auto', overscrollBehavior: 'contain' } }}>
    <div className="space-y-5 pt-3">
      {confirming ? <>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30 animate-fadeIn">
          <FiCheckCircle className="mb-3 text-2xl text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{recipe.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Confirm after cooking. We’ll deduct the ingredients for {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'} and record the usage in Kitchen Insights.</p>
        </div>
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">What will leave your pantry</h4>
          {recipe.ingredients.flatMap(ingredient => ingredient.allocations).map(allocation => <div key={allocation.itemId} className="flex items-start justify-between gap-3 border-b border-slate-100 py-2.5 text-xs dark:border-slate-800"><span className="min-w-0 break-words font-medium">{allocation.productName}<span className="mt-1 block text-[10px] font-normal text-slate-400">{allocation.expiryDate ? `Expiry: ${allocation.expiryDate}` : 'No expiry date set'}</span></span><span className="shrink-0 font-semibold">{quantityLabel(allocation.quantity, allocation.unit)}</span></div>)}
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">We use the earliest-expiring stock first. Everything is rechecked before saving; ingredients past their recorded expiry are excluded.</p>
      </> : cookMode ? <div className="space-y-5 animate-fadeIn">
        {/* Progress & Exit */}
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900 p-3.5">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 dark:text-emerald-300 mb-1.5">
              <span>Step {activeStep + 1} of {totalSteps}</span>
              <span>{stepProgress}% complete</span>
            </div>
            <div className="h-2 w-full rounded-full bg-emerald-200/70 dark:bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full bg-emerald-600 transition-all duration-300" style={{ width: `${stepProgress}%` }} />
            </div>
          </div>
          <button type="button" onClick={() => setCookMode(false)} className="shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition cursor-pointer">
            Overview
          </button>
        </div>

        {/* Built-In Kitchen Timer */}
        <div className={`rounded-2xl border p-4 transition-colors ${timerDone ? 'border-amber-400 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40 animate-pulse' : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FiClock className={`text-lg ${timerRunning ? 'text-emerald-600 animate-spin' : timerDone ? 'text-amber-600' : 'text-slate-500'}`} />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{timerDone ? 'Timer Finished!' : 'Kitchen Timer'}</p>
                <p className="font-mono text-2xl font-black text-slate-900 dark:text-white tracking-wider">{formatTimer(timerSeconds)}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => { setTimerDone(false); setTimerSeconds(s => Math.max(60, s - 60)); }} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold cursor-pointer hover:bg-slate-100">-1m</button>
              <button type="button" onClick={() => { setTimerDone(false); setTimerSeconds(s => s + 60); }} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold cursor-pointer hover:bg-slate-100">+1m</button>
              <button type="button" onClick={() => { setTimerDone(false); setTimerRunning(r => !r); }} disabled={timerSeconds === 0} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-40">
                {timerRunning ? <><FiPause />Pause</> : <><FiPlay />Start</>}
              </button>
              <button type="button" onClick={() => setPresetTimer(5)} aria-label="Reset timer" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer">
                <FiRotateCcw />
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[1, 3, 5, 10, 15].map(min => (
              <button key={min} type="button" onClick={() => setPresetTimer(min)} className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-400 cursor-pointer transition">
                {min} min
              </button>
            ))}
          </div>
        </div>

        {/* Focused Active Step Card */}
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 px-3 py-1 text-xs font-bold">
              Step {activeStep + 1}
            </span>
            <button type="button" onClick={() => toggleStepDone(activeStep)} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer transition ${completedSteps.includes(activeStep) ? 'bg-emerald-600 text-white animate-checkPop' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              <FiCheck />
              {completedSteps.includes(activeStep) ? 'Completed' : 'Mark step done'}
            </button>
          </div>
          <p className="text-base sm:text-lg font-medium leading-relaxed text-slate-800 dark:text-slate-100">
            {recipe.steps[activeStep] || 'Serve and enjoy!'}
          </p>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button type="button" disabled={activeStep === 0} onClick={() => setActiveStep(s => Math.max(0, s - 1))} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer">
              <FiArrowLeft />Previous
            </button>
            {activeStep < totalSteps - 1 ? (
              <button type="button" onClick={() => { if (!completedSteps.includes(activeStep)) toggleStepDone(activeStep); setActiveStep(s => Math.min(totalSteps - 1, s + 1)); }} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold cursor-pointer transition">
                Done & Next Step<FiArrowRight />
              </button>
            ) : (
              <button type="button" disabled={cooked || !recipe.canCook} onClick={() => { if (!completedSteps.includes(activeStep)) toggleStepDone(activeStep); setCookMode(false); setConfirming(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-40 transition">
                <FiCheckCircle />{cooked ? 'Already Recorded' : 'Finish & Record Meal'}
              </button>
            )}
          </div>
        </div>

        {/* Step Quick Pills */}
        <div className="flex flex-wrap gap-1.5">
          {recipe.steps.map((_, idx) => (
            <button key={idx} type="button" onClick={() => setActiveStep(idx)} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${activeStep === idx ? 'bg-emerald-600 text-white shadow-xs' : completedSteps.includes(idx) ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}>
              {completedSteps.includes(idx) ? `✓ ${idx + 1}` : `Step ${idx + 1}`}
            </button>
          ))}
        </div>

        {/* Ingredient Prep Checklist */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Tap ingredients to check off prep</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recipe.ingredients.map(ingredient => {
              const checked = preppedIngredients.includes(ingredient.id);
              return (
                <button key={ingredient.id} type="button" onClick={() => togglePrepped(ingredient.id)} className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left text-xs transition cursor-pointer ${checked ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30 line-through text-slate-400' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'}`}>
                  <span className="flex items-center gap-2 font-semibold truncate">
                    <span className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                      {checked && <FiCheck size={10} />}
                    </span>
                    <span className="truncate">{ingredient.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-slate-400">{quantityLabel(ingredient.requiredQuantity, ingredient.unit)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div> : <>
        <RecipeArt kind={recipe.kind} className="max-h-48 w-full rounded-2xl object-cover" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">{recipe.subtitle}</p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5"><FiClock />{recipe.minutes} min</span>
              <span className="inline-flex items-center gap-1.5"><FiUsers />{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span>
              <span className="text-emerald-700 dark:text-emerald-400">{recipe.canCook ? 'Your pantry covers every ingredient' : `${recipe.matchPercentage}% pantry match`}</span>
            </div>
          </div>
          {recipe.steps.length > 0 && (
            <button type="button" onClick={() => { setActiveStep(0); setCookMode(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition cursor-pointer hover-lift">
              <LuChefHat className="text-sm" />Start Cook Mode
            </button>
          )}
        </div>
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
      {onCustomize && !confirming && !cookMode && <button disabled={disabled} onClick={onCustomize} className="min-h-11 text-xs font-bold text-emerald-700 underline underline-offset-4 dark:text-emerald-400 cursor-pointer">{customizeLabel || 'Save your own version'}</button>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
      {refreshing && <p role="status" className="text-xs text-slate-400">Refreshing ingredient availability…</p>}
      {!cookMode && (
        <div className="sticky bottom-0 grid grid-cols-1 gap-2 border-t border-slate-100 bg-white pt-4 pb-1 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
          {confirming ? <><button disabled={disabled} onClick={() => setConfirming(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold disabled:opacity-50 dark:border-slate-700 cursor-pointer"><FiArrowLeft />Back to recipe</button><button disabled={disabled || cooked || (!recipe.canCook && !retryRecording)} onClick={onCook} className="min-h-12 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">{busy === 'cook' ? 'Recording meal…' : retryRecording && error ? 'Retry this recording' : 'Confirm & update pantry'}</button></> : <><button disabled={disabled || (!hideShopping && recipe.missingCount === 0)} onClick={hideShopping ? onClose : onShop} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"><FiShoppingBag />{hideShopping ? 'Back to weekly plan' : busy === 'shopping' ? 'Updating list…' : 'Add missing to list'}</button><button disabled={disabled || cooked || !recipe.canCook} onClick={() => setConfirming(true)} className="min-h-12 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer">{cooked ? 'Recorded as cooked' : 'I cooked this'}</button></>}
        </div>
      )}
    </div>
  </Modal>;
}
