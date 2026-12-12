type Props = {
  threshold: number;
  target: number;
  unit: string;
  onChange: (field: 'lowStockThreshold' | 'refillTarget', value: number) => void;
};

export default function StockSettingsFields({ threshold, target, unit, onChange }: Props) {
  return <fieldset className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5 dark:border-emerald-900 dark:bg-emerald-950/20">
    <legend className="px-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">Your refill routine</legend>
    <p className="mb-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">Set the stock level that works for your kitchen. Both values use {unit || 'the item’s unit'}.</p>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {([{ field: 'lowStockThreshold', label: 'Remind me at or below', value: threshold }, { field: 'refillTarget', label: 'Refill up to', value: target }] as const).map(({ field, label, value }) =>
        <label key={field} className="flex min-w-0 flex-col gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {label}<span className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:ring-2 focus-within:ring-emerald-500 dark:border-slate-700 dark:bg-slate-800">
            <input aria-label={`${label} (${unit})`} type="number" min="0" max="1000000000" step="any" required value={value} onChange={event => onChange(field, Number(event.target.value))} className="min-h-11 w-full min-w-0 bg-transparent px-3 outline-none" />
            <span className="shrink-0 pr-3 font-normal text-slate-500">{unit}</span>
          </span>
        </label>)}
    </div>
    {target <= threshold && <p role="alert" className="mt-3 text-xs text-rose-600 dark:text-rose-400">Refill target must be greater than the reminder level.</p>}
  </fieldset>;
}
