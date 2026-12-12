import { useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiCalendar, FiCheck, FiCodesandbox, FiZap, FiX } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../stores/store";
import { addKitchenItems } from "../stores/slices/KitchenSlice";
import StockSettingsFields from "../components/StockSettingsFields";
import ThemeToggle from "../components/ThemeToggle";
import {
  EXPIRY_PRESETS,
  KITCHEN_CATEGORIES,
  KITCHEN_UNITS,
  QUICK_PANTRY_STAPLES,
  STORAGE_LOCATIONS,
  getFutureDateString,
} from "../constants/kitchenOptions";

const defaultFormState = {
  productName: "",
  category: "Pantry Items",
  quantity: "1",
  lowStockThreshold: 2,
  refillTarget: 5,
  unit: "Pieces",
  storageLocation: "Pantry",
  expiryDate: "",
  notes: "",
};

const AddItemsToKitchen = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { loading } = useSelector((state: RootState) => state.kitchen);

  const [kitchenItems, setKitchenItems] = useState(defaultFormState);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleProductFormData = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setKitchenItems((prev) => ({
      ...prev,
      [name]: value,
    }));
    setFormError(null);
  };

  const applyQuickStaple = (staple: (typeof QUICK_PANTRY_STAPLES)[number]) => {
    setKitchenItems({
      productName: staple.productName,
      category: staple.category,
      quantity: String(staple.quantity),
      lowStockThreshold: Math.max(0.5, Number((staple.quantity * 0.4).toFixed(2))),
      refillTarget: Math.max(staple.quantity, 2),
      unit: staple.unit,
      storageLocation: staple.storageLocation,
      expiryDate: getFutureDateString(staple.days),
      notes: "",
    });
    setFormError(null);
    setFormSuccess(null);
  };

  const handleKitchenItemForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmedName = kitchenItems.productName.trim();
    if (!trimmedName) {
      setFormError("Please enter a product name.");
      return;
    }

    const numericQuantity = Number(kitchenItems.quantity);
    if (!Number.isFinite(numericQuantity) || numericQuantity < 0) {
      setFormError("Please enter a valid non-negative quantity.");
      return;
    }

    if (kitchenItems.refillTarget <= kitchenItems.lowStockThreshold) {
      setFormError("Refill target must be greater than the low-stock reminder level.");
      return;
    }

    try {
      const result = await dispatch(
        addKitchenItems({
          ...kitchenItems,
          productName: trimmedName,
          quantity: numericQuantity,
        })
      ).unwrap();

      setFormSuccess(result?.message || "Product added to inventory successfully!");
      setKitchenItems(defaultFormState);

      setTimeout(() => setFormSuccess(null), 5000);
    } catch (err) {
      setFormError(typeof err === "string" ? err : "Failed to add product to kitchen.");
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 w-full min-h-screen transition-colors">
      {/* Top Header */}
      <div className="bg-white dark:bg-slate-900 py-4 border-b border-gray-100 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
        <div className="flex gap-x-3.5 sm:gap-x-4 items-center">
          <div className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-2xl p-2 sm:p-2.5 rounded-2xl shadow-xs shrink-0">
            <FiCodesandbox />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white tracking-tight">
              Restock Pantry
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 font-medium mt-0.5">
              Stock items and track expiry in your kitchen pantry
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <div className="hidden md:flex items-center shrink-0">
            <ThemeToggle />
          </div>
          <Link
            to="/kitchenitems"
            className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-xl transition"
          >
            <span>View Pantry</span>
            <FiArrowRight />
          </Link>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 animate-fadeIn pb-24 sm:pb-12 space-y-5">
        {/* Quick-Fill Staples Bar */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl shadow-2xs border border-gray-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
            <FiZap className="text-amber-500" />
            <span>Quick Fill Common Staples</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_PANTRY_STAPLES.map((staple) => (
              <button
                key={staple.productName}
                type="button"
                onClick={() => applyQuickStaple(staple)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 text-xs font-semibold text-gray-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 transition cursor-pointer active:scale-95"
              >
                + {staple.productName} ({staple.quantity} {staple.unit})
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleKitchenItemForm}
          className="bg-white dark:bg-slate-900 p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 space-y-6 transition-colors"
        >
          <div className="border-b border-gray-100 dark:border-slate-800 pb-4">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">Product Information</h3>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
              Fill in details about the item you want to add to your kitchen.
            </p>
          </div>

          {formSuccess && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-2 animate-fadeIn">
              <div className="flex items-center gap-2 flex-wrap">
                <FiCheck className="text-base text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{formSuccess}</span>
                <Link to="/kitchenitems" className="font-bold underline underline-offset-2 text-xs ml-1">
                  Open Pantry →
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setFormSuccess(null)}
                aria-label="Dismiss success message"
                className="text-emerald-700 dark:text-emerald-400 font-bold ml-2 cursor-pointer"
              >
                <FiX />
              </button>
            </div>
          )}

          {formError && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm px-4 py-3 rounded-xl flex items-center justify-between animate-fadeIn">
              <span>{formError}</span>
              <button
                type="button"
                onClick={() => setFormError(null)}
                aria-label="Dismiss error message"
                className="text-red-700 dark:text-red-400 font-bold ml-2 cursor-pointer"
              >
                <FiX />
              </button>
            </div>
          )}

          {/* Product Name & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex flex-col space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="productName">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="productName"
                name="productName"
                required
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition"
                placeholder="e.g. Basmati Rice, Olive Oil"
                onChange={handleProductFormData}
                value={kitchenItems.productName}
              />
            </div>

            <div className="flex flex-col space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="category">
                Category
              </label>
              <select
                id="category"
                name="category"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition cursor-pointer"
                onChange={handleProductFormData}
                value={kitchenItems.category}
              >
                {KITCHEN_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex flex-col space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="quantity">
                Quantity
              </label>
              <input
                id="quantity"
                name="quantity"
                type="number"
                min="0"
                step="any"
                required
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition"
                placeholder="Enter quantity"
                onChange={handleProductFormData}
                value={kitchenItems.quantity}
              />
            </div>

            <div className="flex flex-col space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="unit">
                Unit
              </label>
              <select
                id="unit"
                name="unit"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition cursor-pointer"
                onChange={handleProductFormData}
                value={kitchenItems.unit}
              >
                {KITCHEN_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Storage Location & Expiry Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex flex-col space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="storageLocation">
                Storage Location
              </label>
              <select
                id="storageLocation"
                name="storageLocation"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition cursor-pointer"
                onChange={handleProductFormData}
                value={kitchenItems.storageLocation}
              >
                {STORAGE_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col space-y-1.5">
              <label className="text-sm font-semibold text-gray-700 dark:text-slate-300 flex items-center gap-1.5" htmlFor="expiryDate">
                <FiCalendar className="text-emerald-600 dark:text-emerald-400" />
                <span>Expiry Date</span>
              </label>
              <input
                id="expiryDate"
                name="expiryDate"
                type="date"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition"
                onChange={handleProductFormData}
                value={kitchenItems.expiryDate}
              />
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {EXPIRY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setKitchenItems((prev) => ({ ...prev, expiryDate: getFutureDateString(preset.days) }))}
                    className="py-1 px-1.5 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-emerald-300 transition cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <StockSettingsFields
            threshold={kitchenItems.lowStockThreshold}
            target={kitchenItems.refillTarget}
            unit={kitchenItems.unit}
            onChange={(field, value) => setKitchenItems((previous) => ({ ...previous, [field]: value }))}
          />

          {/* Notes */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="notes">
              Notes (Optional)
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500/10 transition"
              placeholder="Brand preference, batch number, or cooking notes..."
              onChange={handleProductFormData}
              value={kitchenItems.notes}
            />
          </div>

          {/* Form Actions */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:flex-1 py-3 px-6 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 active:scale-95 text-white font-bold text-sm shadow-md transition-all duration-200 disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Restocking..." : "Restock Pantry Item"}
            </button>
            <button
              type="button"
              className="w-full sm:w-auto py-3 px-6 rounded-xl bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 active:scale-95 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 font-semibold text-sm transition cursor-pointer"
              onClick={() => {
                setKitchenItems(defaultFormState);
                setFormError(null);
              }}
            >
              Reset Form
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddItemsToKitchen;
