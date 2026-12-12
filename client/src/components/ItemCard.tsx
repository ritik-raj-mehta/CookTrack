import { useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaCartPlus, FaRegCalendarCheck } from "react-icons/fa";
import { IoLocationOutline } from "react-icons/io5";
import { MdDeleteOutline } from "react-icons/md";
import { FiAlertCircle, FiCheck, FiCheckCircle, FiEdit3, FiMinus, FiPlus } from "react-icons/fi";
import { expiryDays, getThreshold, refillQuantity } from "../utils/inventory";
import type { RootState } from "../stores/store";
import type { ItemsTypes } from "../types/KitchenTypes";

type ProductPropTypes = {
  productData: ItemsTypes[];
  onDelete?: (item: ItemsTypes) => void;
  onEdit?: (item: ItemsTypes) => void;
  onAddToShoppingList?: (item: ItemsTypes) => Promise<void> | void;
  onQuickAdjust?: (item: ItemsTypes, delta: number) => Promise<void> | void;
};

const getQuickStep = (item: ItemsTypes) => {
  const unit = (item.unit || "").toLowerCase();
  if ((unit === "grams" || unit === "ml") && Number(item.quantity) >= 50) return 50;
  if (Number(item.quantity) > 0 && Number(item.quantity) < 1) return Number(item.quantity);
  return 1;
};

const ItemCard = ({
  productData,
  onDelete,
  onEdit,
  onAddToShoppingList,
  onQuickAdjust,
}: ProductPropTypes) => {
  const { shoppingItems } = useSelector((state: RootState) => state.kitchen);
  const [addingIds, setAddingIds] = useState<Record<string, boolean>>({});
  const [adjustingIds, setAdjustingIds] = useState<Record<string, boolean>>({});
  const [addError, setAddError] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  const handleQuickStep = async (k: ItemsTypes, itemId: string, delta: number) => {
    if (!onQuickAdjust || adjustingIds[itemId]) return;
    setAddError(null);
    setAdjustingIds((prev) => ({ ...prev, [itemId]: true }));
    try {
      await onQuickAdjust(k, delta);
    } catch (err) {
      setAddError(typeof err === "string" ? err : "Could not update stock level. Please try again.");
    } finally {
      setAdjustingIds((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  const handleAddToList = async (k: ItemsTypes, itemId: string) => {
    if (!onAddToShoppingList) return;
    setAddError(null);
    setAddingIds((prev) => ({ ...prev, [itemId]: true }));
    try {
      await onAddToShoppingList(k);
      setAddedIds((prev) => ({ ...prev, [itemId]: true }));
      setTimeout(() => {
        setAddedIds((prev) => ({ ...prev, [itemId]: false }));
      }, 3000);
    } catch (err) {
      setAddError(typeof err === "string" ? err : "Could not add this item to your market list. Please try again.");
    } finally {
      setAddingIds((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  const pendingNames = useMemo(() => new Map((shoppingItems || []).filter(item => !item.isBought).map(item => [`${item.name.trim().toLowerCase()}:${item.unit}`, item])), [shoppingItems]);

  return (
    <>
    {addError && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{addError}</p>}
    <div className="stagger-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 pb-8 place-content-center gap-4 sm:gap-5 lg:gap-6">
      {productData.map((k, idx) => {
        const itemId = k._id || (k as { productId?: string }).productId || String(idx);
        const isLowStock = Number(k.quantity) <= getThreshold(k);
        const isOutOfStock = Number(k.quantity) === 0;
        const daysLeft = expiryDays(k.expiryDate);
        const expiringSoon = daysLeft !== null && daysLeft <= 3;

        // Check if item is already in shopping list (pending purchase)
        const targetCartItem = pendingNames.get(`${(k.productName || '').trim().toLowerCase()}:${k.unit}`);
        const isInShoppingList = Boolean(targetCartItem);

        let stockBadge = (
          <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold tracking-tight whitespace-nowrap">
            In Stock
          </span>
        );

        if (isOutOfStock) {
          stockBadge = (
            <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold tracking-tight animate-pulse whitespace-nowrap">
              Out of Stock
            </span>
          );
        } else if (isLowStock) {
          stockBadge = (
            <span className="bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold tracking-tight whitespace-nowrap">
              Low Stock ({k.quantity})
            </span>
          );
        }

        return (
          <div
            key={itemId}
            className={`bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 lg:p-6 shadow-xs hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between border ${
              isOutOfStock
                ? "border-rose-200/90 dark:border-rose-900/60 bg-gradient-to-b from-rose-50/20 dark:from-rose-950/20 to-white dark:to-slate-900"
                : isLowStock
                ? "border-amber-200/90 dark:border-amber-900/60 bg-gradient-to-b from-amber-50/20 dark:from-amber-950/20 to-white dark:to-slate-900"
                : "border-gray-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800"
            }`}
          >
            <div>
              {/* Header: Title & Stock Status */}
              <div className="flex justify-between items-start gap-2.5">
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-base sm:text-lg text-slate-800 dark:text-white break-words leading-snug">
                    {k.productName}
                  </h3>
                  <span className="inline-block text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md mt-1 truncate max-w-full">
                    {k.category || "Pantry"}
                  </span>
                </div>
                <div className="shrink-0">{stockBadge}</div>
              </div>

              {/* Specs: Quantity (with inline stepper) & Storage Location */}
              <div className="grid grid-cols-2 gap-2 sm:gap-3 py-2.5 sm:py-3 mt-2 text-xs sm:text-sm bg-slate-50/80 dark:bg-slate-800/60 p-2.5 sm:p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                    Quantity
                  </p>
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <p
                      className={`font-bold truncate ${
                        isLowStock ? "text-amber-700 dark:text-amber-400" : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      <span>{k.quantity} </span>
                      <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">{k.unit}</span>
                    </p>
                    {onQuickAdjust && k._id && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={adjustingIds[itemId] || Number(k.quantity) <= 0}
                          onClick={() => handleQuickStep(k, itemId, -getQuickStep(k))}
                          aria-label={`Use ${getQuickStep(k)} ${k.unit} of ${k.productName}`}
                          title={`-${getQuickStep(k)} ${k.unit}`}
                          className="w-6 h-6 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/60 flex items-center justify-center transition active:scale-90 disabled:opacity-35 cursor-pointer"
                        >
                          <FiMinus size={11} />
                        </button>
                        <button
                          type="button"
                          disabled={adjustingIds[itemId]}
                          onClick={() => handleQuickStep(k, itemId, getQuickStep(k))}
                          aria-label={`Add ${getQuickStep(k)} ${k.unit} of ${k.productName}`}
                          title={`+${getQuickStep(k)} ${k.unit}`}
                          className="w-6 h-6 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 dark:hover:bg-emerald-950/60 flex items-center justify-center transition active:scale-90 disabled:opacity-35 cursor-pointer"
                        >
                          <FiPlus size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] sm:text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                    Location
                  </p>
                  <p className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 mt-0.5 truncate">
                    <IoLocationOutline className="text-emerald-600 dark:text-emerald-400 text-sm shrink-0" />
                    <span className="truncate">{k.storageLocation || "Pantry"}</span>
                  </p>
                </div>
              </div>

              {/* Expiry Date */}
              <div className="pt-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400 dark:text-slate-500 font-medium text-[11px] sm:text-xs shrink-0">Expiry:</span>
                <span
                  className={`flex items-center gap-1.5 font-semibold px-2 py-0.5 rounded-md text-[11px] sm:text-xs min-w-0 ${
                    daysLeft !== null && daysLeft < 0
                      ? "text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60"
                      : expiringSoon
                      ? "text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900/60"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <FaRegCalendarCheck
                    className={
                      daysLeft !== null && daysLeft < 0
                        ? "text-rose-600 dark:text-rose-400 shrink-0"
                        : expiringSoon
                        ? "text-amber-600 dark:text-amber-400 shrink-0"
                        : "text-emerald-600 dark:text-emerald-400 shrink-0"
                    }
                  />
                  <span className="truncate">
                    {daysLeft !== null
                      ? daysLeft < 0
                        ? `Expired ${Math.abs(daysLeft)}d ago · ${k.expiryDate}`
                        : daysLeft === 0
                        ? `Expires today · ${k.expiryDate}`
                        : daysLeft <= 7
                        ? `${daysLeft}d left · ${k.expiryDate}`
                        : k.expiryDate
                      : k.expiryDate || "No date set"}
                  </span>
                </span>
              </div>

              {/* Notes */}
              {k.notes && (
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-2 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl italic border border-slate-100 dark:border-slate-800 line-clamp-2">
                  "{k.notes}"
                </p>
              )}

              {/* Low Stock / Out of Stock Refill Callout */}
              {isLowStock && onAddToShoppingList && (
                <div className="mt-3.5 pt-3 border-t border-dashed border-amber-200/80 dark:border-amber-900/60 space-y-2 animate-fadeIn">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1 truncate">
                      <FiAlertCircle className="text-amber-600 dark:text-amber-400 text-xs shrink-0" />
                      <span>{isOutOfStock ? "Out of stock!" : "Refill needed"}</span>
                    </span>
                    {isInShoppingList ? (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1 shrink-0">
                        <FiCheck className="text-xs stroke-3" /> In Market List
                      </span>
                    ) : (
                      <span className="text-amber-600/90 dark:text-amber-400/90 font-medium shrink-0">Refill to {k.refillTarget ?? 5} {k.unit}</span>
                    )}
                  </div>

                  {isInShoppingList ? (
                    <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
                      <div className="flex-1 py-2 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/90 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-1.5 text-xs font-bold shadow-2xs min-w-0">
                        <FiCheckCircle className="text-emerald-600 dark:text-emerald-400 text-sm shrink-0" />
                        <span className="truncate">
                          In List ({targetCartItem?.neededQuantity} {targetCartItem?.unit})
                        </span>
                      </div>
                      <NavLink
                        to="/additemstoshoppingcart"
                        className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition hover-lift text-center active:scale-95 whitespace-nowrap"
                        title="View and manage in market list"
                      >
                        View Cart →
                      </NavLink>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={addingIds[itemId]}
                      onClick={() => handleAddToList(k, itemId)}
                      className={`w-full py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 min-h-[40px] ${
                        addedIds[itemId]
                          ? "bg-emerald-600 text-white shadow-emerald-200 dark:shadow-none"
                          : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-amber-200/50 dark:shadow-none hover-lift"
                      }`}
                    >
                      {addedIds[itemId] ? (
                        <>
                          <FiCheck className="text-sm stroke-3" />
                          <span>Added to Market List!</span>
                        </>
                      ) : (
                        <>
                          <FaCartPlus className="text-sm shrink-0" />
                          <span>{addingIds[itemId] ? "Adding..." : `Add ${refillQuantity(k)} ${k.unit} to list`}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Edit & Delete Actions */}
            <div className="pt-3.5 mt-3 border-t border-gray-100 dark:border-slate-800 flex items-center gap-2">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(k)}
                  className="flex-1 py-2 px-2.5 sm:px-3 rounded-xl flex items-center justify-center gap-1 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-semibold border border-blue-200/80 dark:border-blue-900/60 text-xs sm:text-sm cursor-pointer transition shadow-2xs hover-lift active:scale-95 min-h-[38px]"
                >
                  <FiEdit3 className="text-sm shrink-0" />
                  <span>Edit</span>
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(k)}
                  className="flex-1 py-2 px-2.5 sm:px-3 rounded-xl flex items-center justify-center gap-1 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-semibold border border-rose-200/80 dark:border-rose-900/60 text-xs sm:text-sm cursor-pointer transition shadow-2xs hover-lift active:scale-95 min-h-[38px]"
                  title="Finish, consume, or remove from pantry"
                >
                  <MdDeleteOutline className="text-base shrink-0" />
                  <span className="truncate">Use / Remove</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
};

export default ItemCard;
