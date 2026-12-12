import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FaCartPlus, FaFilePdf } from "react-icons/fa";
import {
  FiAlertTriangle,
  FiBox,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiCircle,
  FiClock,
  FiEdit3,
  FiLayers,
  FiList,
  FiPlus,
  FiSearch,
  FiTrash2,
  FiX,
  FiZap,
} from "react-icons/fi";
import ThemeToggle from "../components/ThemeToggle";
import type { AppDispatch, RootState } from "../stores/store";
import {
  addKitchenItems,
  addItemsToShoppingCart,
  clearKitchenError,
  clearKitchenMessage,
  deleteShoppingItem,
  fetchKitchenData,
  fetchShoppingItems,
  toggleShoppingItemBought,
  updateShoppingItem,
} from "../stores/slices/KitchenSlice";
import {
  EXPIRY_PRESETS,
  KITCHEN_CATEGORIES,
  KITCHEN_UNITS,
  QUICK_SHOPPING_STAPLES,
  STORAGE_LOCATIONS,
  getFutureDateString,
} from "../constants/kitchenOptions";
import type { ShoppingItem, ShoppingItemInput } from "../types/KitchenTypes";

export type shoppingItemTypes = ShoppingItemInput;

const AddItemsToShoppingCart = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { kitchenId, userId, isAuthenticated } = useSelector(
    (state: RootState) => state.auth
  );
  const { shoppingItems, kitchenData, loading } = useSelector(
    (state: RootState) => state.kitchen
  );

  const [exporting, setExporting] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "bought">("all");
  const [viewMode, setViewMode] = useState<"list" | "aisles">("list");
  const [quickAddText, setQuickAddText] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [formItem, setFormItem] = useState<{
    name: string;
    neededQuantity: string;
    unit: string;
    notes: string;
  }>({
    name: "",
    neededQuantity: "1",
    unit: "Pieces",
    notes: "",
  });

  // Delete confirmation modal state (single item or clear all bought)
  const [deleteTarget, setDeleteTarget] = useState<
    | { mode: "single"; itemId: string; itemName: string }
    | { mode: "clearBought"; count: number }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Restock to Pantry Modal State
  const [restockModal, setRestockModal] = useState<{
    isOpen: boolean;
    item: ShoppingItem | null;
    productName: string;
    category: string;
    quantity: string;
    unit: string;
    storageLocation: string;
    expiryDate: string;
    notes: string;
  }>({
    isOpen: false,
    item: null,
    productName: "",
    category: "Pantry Items",
    quantity: "1",
    unit: "Pieces",
    storageLocation: "Pantry",
    expiryDate: "",
    notes: "",
  });
  const [isRestocking, setIsRestocking] = useState(false);
  const [restockError, setRestockError] = useState<string | null>(null);

  // Guess food category and storage location from product title
  const guessCategoryAndLocation = (name: string) => {
    const lower = name.toLowerCase();
    if (/milk|cheese|butter|yogurt|cream|curd|paneer|egg/.test(lower)) {
      return { category: "Dairy & Eggs", location: "Refrigerator" };
    }
    if (/apple|banana|tomato|onion|potato|spinach|carrot|lettuce|broccoli|cucumber|orange|lemon|fruit|vegetable/.test(lower)) {
      return { category: "Fruits & Vegetable", location: "Refrigerator" };
    }
    if (/chicken|beef|pork|mutton|fish|salmon|shrimp|meat|bacon|sausage/.test(lower)) {
      return { category: "Meat & Poultry", location: "Refrigerator" };
    }
    if (/ice cream|frozen|pea|nugget/.test(lower)) {
      return { category: "Frozen Fruits", location: "Freezer" };
    }
    if (/bread|bun|bagel|croissant|cake|muffin|flour/.test(lower)) {
      return { category: "Baking Supplies", location: "Pantry" };
    }
    if (/coffee|tea|juice|soda|cola|beer|wine|water/.test(lower)) {
      return { category: "Beverages", location: "Pantry" };
    }
    return { category: "Pantry Items", location: "Pantry" };
  };

  const openRestockModal = (item: ShoppingItem) => {
    setRestockError(null);
    const { category, location } = guessCategoryAndLocation(item.name);
    setRestockModal({
      isOpen: true,
      item,
      productName: item.name,
      category,
      quantity: String(item.neededQuantity || 1),
      unit: item.unit || "Pieces",
      storageLocation: location,
      expiryDate: "",
      notes: item.notes || "",
    });
  };

  const handleRestockSubmit = async (removeFromList: boolean) => {
    if (isRestocking) return;
    const parsedQty = Number(restockModal.quantity);
    if (!restockModal.productName.trim() || !Number.isFinite(parsedQty) || parsedQty <= 0 || !restockModal.expiryDate) {
      setRestockError("Enter a product name, a positive quantity, and the expiry date from the product.");
      return;
    }
    setRestockError(null);
    setIsRestocking(true);
    try {
      await dispatch(
        addKitchenItems({
          productName: restockModal.productName.trim(),
          restockItemId: restockModal.item?.pantryItemId,
          category: restockModal.category,
          quantity: parsedQty,
          unit: restockModal.unit,
          storageLocation: restockModal.storageLocation,
          expiryDate: restockModal.expiryDate,
          notes: restockModal.notes ? restockModal.notes.trim() : "",
        })
      ).unwrap();

      // Close after the stock write succeeds so a list-cleanup error cannot invite a second restock.
      setRestockModal((previous) => ({ ...previous, isOpen: false }));
      if (removeFromList && restockModal.item?._id) {
        try {
          await dispatch(deleteShoppingItem(restockModal.item._id)).unwrap();
        } catch {
          setFormError("Pantry stock was updated, but the shopping entry could not be removed. Remove it manually; do not restock it again.");
          return;
        }
        setFormSuccess(
          `Restocked "${restockModal.productName}" into pantry inventory and cleared from market list!`
        );
      } else {
        setFormSuccess(
          `Restocked "${restockModal.productName}" into pantry inventory!`
        );
      }

      setTimeout(() => setFormSuccess(null), 4000);
    } catch (err) {
      console.error("Failed to restock item to pantry:", err);
      setRestockError(typeof err === "string" ? err : "Unable to restock. Please try again.");
    } finally {
      setIsRestocking(false);
    }
  };

  // Edit Shopping Item State
  const [editModal, setEditModal] = useState<{
    isOpen: boolean;
    item: ShoppingItem | null;
    name: string;
    neededQuantity: string;
    unit: string;
    notes: string;
  }>({
    isOpen: false,
    item: null,
    name: "",
    neededQuantity: "1",
    unit: "Pieces",
    notes: "",
  });
  const [isUpdatingItem, setIsUpdatingItem] = useState(false);
  const [editItemError, setEditItemError] = useState<string | null>(null);

  const handleOpenEditModal = (item: ShoppingItem) => {
    setEditModal({
      isOpen: true,
      item,
      name: item.name || "",
      neededQuantity: String(item.neededQuantity || 1),
      unit: item.unit || "Pieces",
      notes: item.notes || "",
    });
    setEditItemError(null);
  };

  const handleSaveEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal.item?._id) return;
    const cleanName = editModal.name.trim();
    if (!cleanName) {
      setEditItemError("Product name cannot be empty.");
      return;
    }
    const parsedQty = Number(editModal.neededQuantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setEditItemError("Needed quantity must be greater than zero.");
      return;
    }

    setIsUpdatingItem(true);
    setEditItemError(null);
    try {
      await dispatch(
        updateShoppingItem({
          itemId: editModal.item._id,
          data: {
            name: cleanName,
            neededQuantity: parsedQty,
            unit: editModal.unit,
            notes: editModal.notes ? editModal.notes.trim() : "",
          },
        })
      ).unwrap();

      setFormSuccess(`Updated "${cleanName}" successfully!`);
      setEditModal((prev) => ({ ...prev, isOpen: false }));
      setTimeout(() => setFormSuccess(null), 3500);
    } catch (err) {
      console.error("Failed to update item:", err);
      setEditItemError(typeof err === "string" ? err : "Failed to update item.");
    } finally {
      setIsUpdatingItem(false);
    }
  };

  // Fetch shopping items and kitchen metadata on mount
  useEffect(() => {
    if (isAuthenticated && kitchenId) {
      dispatch(fetchShoppingItems());
      if (!kitchenData && userId) {
        dispatch(fetchKitchenData());
      }
    }

    return () => {
      dispatch(clearKitchenMessage());
      dispatch(clearKitchenError());
    };
  }, [dispatch, isAuthenticated, kitchenId, userId, kitchenData]);

  // Handle form field change
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormItem((prev) => ({
      ...prev,
      [name]: value,
    }));
    setFormError(null);
  };

  // Submit new shopping item
  const handleAddItemSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmedName = formItem.name.trim();
    if (!trimmedName) {
      setFormError("Please enter a product name.");
      return;
    }

    const parsedQty = Number(formItem.neededQuantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setFormError("Please enter a needed quantity greater than zero.");
      return;
    }

    try {
      const result = await dispatch(
        addItemsToShoppingCart({
          name: trimmedName,
          neededQuantity: parsedQty,
          unit: formItem.unit,
          notes: formItem.notes.trim(),
        })
      ).unwrap();

      setFormSuccess(result?.message || "Item added to your shopping list!");
      setFormItem({
        name: "",
        neededQuantity: "1",
        unit: "Pieces",
        notes: "",
      });

      setTimeout(() => setFormSuccess(null), 4000);
    } catch (err) {
      setFormError(typeof err === "string" ? err : "Failed to add item to shopping list.");
    }
  };

  // Toggle item bought status
  const handleToggleBought = async (itemId: string) => {
    const targetItem = shoppingItems.find((i) => i._id === itemId);
    try {
      await dispatch(toggleShoppingItemBought(itemId)).unwrap();
    } catch (failure) {
      setFormError(typeof failure === "string" ? failure : "Could not update purchase status.");
      return;
    }

    // If item was previously pending, it is now marked as BOUGHT -> Trigger Restock Prompt!
    if (targetItem && !targetItem.isBought) {
      openRestockModal(targetItem);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setFormError(null);
    try {
      if (deleteTarget.mode === "single") {
        await dispatch(deleteShoppingItem(deleteTarget.itemId)).unwrap();
        setFormSuccess(`Removed "${deleteTarget.itemName}" from market list.`);
      } else {
        const boughtIds = effectiveItems.filter((item) => item.isBought).map((item) => item._id);
        await Promise.all(boughtIds.map((id) => dispatch(deleteShoppingItem(id)).unwrap()));
        setFormSuccess(`Cleared ${boughtIds.length} purchased ${boughtIds.length === 1 ? "item" : "items"} from market list.`);
      }
      setDeleteTarget(null);
      setTimeout(() => setFormSuccess(null), 3500);
    } catch (err) {
      setFormError(typeof err === "string" ? err : "Could not remove item(s). Please try again.");
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const effectiveItems = useMemo(() => {
    return Array.isArray(shoppingItems) ? shoppingItems : [];
  }, [shoppingItems]);

  const filteredItems = useMemo(() => {
    return effectiveItems.filter((item: ShoppingItem) => {
      const matchesSearch =
        !searchTerm.trim() ||
        item.name.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
        (item.notes && item.notes.toLowerCase().includes(searchTerm.trim().toLowerCase()));

      const matchesStatus =
        filterStatus === "all" ||
        (filterStatus === "pending" && !item.isBought) ||
        (filterStatus === "bought" && item.isBought);

      return matchesSearch && matchesStatus;
    });
  }, [effectiveItems, searchTerm, filterStatus]);

  const totalCount = effectiveItems.length;
  const pendingCount = effectiveItems.filter((i) => !i.isBought).length;
  const boughtCount = effectiveItems.filter((i) => i.isBought).length;
  const progressPercent = totalCount > 0 ? Math.round((boughtCount / totalCount) * 100) : 0;

  const groupedByAisle = useMemo(() => {
    const groups = new Map<string, ShoppingItem[]>();
    for (const item of filteredItems) {
      const { category } = guessCategoryAndLocation(item.name);
      const list = groups.get(category) || [];
      list.push(item);
      groups.set(category, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredItems]);

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickAddText.trim();
    if (!raw || isQuickAdding) return;

    const unitAliases: Record<string, string> = {
      kg: "kg", kilo: "kg", kilos: "kg",
      g: "grams", gram: "grams", grams: "grams",
      l: "liters", liter: "liters", liters: "liters", litre: "liters", litres: "liters",
      ml: "ml",
      cup: "cups", cups: "cups",
      can: "cans", cans: "cans",
      bottle: "bottles", bottles: "bottles",
      pack: "package", pkg: "package", package: "package", packages: "package",
      pc: "Pieces", pcs: "Pieces", piece: "Pieces", pieces: "Pieces",
    };

    const tokens = raw.split(/\s+/);
    let neededQuantity = 1;
    let unit = "Pieces";
    let nameTokens = tokens;

    if (tokens.length >= 2 && /^\d+(\.\d+)?$/.test(tokens[0])) {
      const parsed = Number(tokens[0]);
      if (parsed > 0) {
        neededQuantity = parsed;
        const maybeUnit = tokens[1].toLowerCase();
        if (tokens.length >= 3 && unitAliases[maybeUnit]) {
          unit = unitAliases[maybeUnit];
          nameTokens = tokens.slice(2);
        } else {
          nameTokens = tokens.slice(1);
        }
      }
    }

    const name = nameTokens.join(" ").trim();
    if (!name) return;

    setIsQuickAdding(true);
    setFormError(null);
    try {
      await dispatch(addItemsToShoppingCart({ name, neededQuantity, unit, notes: "" })).unwrap();
      setQuickAddText("");
      setFormSuccess(`Added ${neededQuantity} ${unit} of "${name}" to your market list!`);
      setTimeout(() => setFormSuccess(null), 3000);
    } catch (err) {
      setFormError(typeof err === "string" ? err : "Could not quick-add item.");
    } finally {
      setIsQuickAdding(false);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "Recently";
    const date = new Date(dateStr);
    const diffMs = Date.now() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 3600 * 24));
    if (diffDays <= 0) {
      const diffHours = Math.floor(diffMs / (1000 * 3600));
      if (diffHours <= 0) return "Just now";
      if (diffHours === 1) return "1 hr ago";
      return `${diffHours} hrs ago`;
    }
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  };

  const handleDownloadPDF = async () => {
    if (exporting || shoppingItems.length === 0) return;
    setExporting(true);
    try {
      const { downloadShoppingPdf } = await import("../utils/shoppingPdf");
      downloadShoppingPdf(shoppingItems, kitchenData?.kitchenName || "My Kitchen");
    } catch {
      setFormError("Unable to generate your PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 w-full min-h-screen transition-colors">
      {/* Top Header Bar */}
      <div className="bg-white dark:bg-slate-900 py-4 border-b border-gray-100 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        <div className="flex gap-x-3.5 sm:gap-x-4 items-center">
          <div className="bg-green-100 dark:bg-emerald-950/60 text-2xl p-2 sm:p-2.5 rounded-2xl text-green-700 dark:text-emerald-400 shadow-2xs shrink-0">
            <FaCartPlus />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white">
              Market List
            </h1>
            <p className="text-xs sm:text-sm font-medium text-gray-500 dark:text-slate-400">
              Manage items needed for {kitchenData?.kitchenName || "your kitchen"}'s market run
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          <div className="hidden md:flex items-center shrink-0">
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={exporting || shoppingItems.length === 0}
            className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 hover:border-gray-400 dark:hover:border-slate-600 active:scale-95 text-gray-700 dark:text-slate-200 hover:text-black dark:hover:text-white py-2.5 px-3 sm:px-4 rounded-xl font-semibold text-xs sm:text-sm shadow-2xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Download Market List as PDF"
          >
            <FaFilePdf className="text-red-500 text-base shrink-0" />
            <span>{exporting ? "Exporting..." : "Download PDF"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 active:scale-95 text-white py-2.5 px-3 sm:px-4 rounded-xl font-semibold text-xs sm:text-sm shadow-xs transition cursor-pointer"
          >
            {showAddForm ? <FiX className="text-base shrink-0" /> : <FiPlus className="text-base shrink-0" />}
            <span>{showAddForm ? "Close Form" : "Add Item"}</span>
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24 sm:pb-12">
        {/* Global Feedback Banners */}
        {formSuccess && (
          <div role="status" className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-2 animate-fadeIn">
            <div className="flex items-center gap-2">
              <FiCheck className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{formSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setFormSuccess(null)}
              aria-label="Dismiss notification"
              className="text-emerald-700 dark:text-emerald-400 font-bold ml-2 cursor-pointer"
            >
              <FiX />
            </button>
          </div>
        )}

        {formError && (
          <div role="alert" className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs sm:text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-2 animate-fadeIn">
            <span>{formError}</span>
            <button
              type="button"
              onClick={() => setFormError(null)}
              aria-label="Dismiss error"
              className="text-red-600 dark:text-red-400 font-bold ml-2 cursor-pointer"
            >
              <FiX />
            </button>
          </div>
        )}

        {/* Quick Stats Cards */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:gap-5">
          <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 lg:p-5 rounded-xl shadow-2xs border border-gray-100 dark:border-slate-800 flex items-center justify-between transition-colors">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                Total Items
              </p>
              <h3 className="text-lg sm:text-2xl font-bold text-gray-800 dark:text-white mt-0.5 sm:mt-1">{totalCount}</h3>
            </div>
            <div className="bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 p-2 sm:p-2.5 lg:p-3 rounded-full text-base sm:text-lg lg:text-xl shrink-0">
              <FaCartPlus />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 lg:p-5 rounded-xl shadow-2xs border border-gray-100 dark:border-slate-800 flex items-center justify-between transition-colors">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                To Buy
              </p>
              <h3 className="text-lg sm:text-2xl font-bold text-orange-600 dark:text-orange-400 mt-0.5 sm:mt-1">{pendingCount}</h3>
            </div>
            <div className="bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 p-2 sm:p-2.5 lg:p-3 rounded-full text-base sm:text-lg lg:text-xl shrink-0">
              <FiCircle />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 lg:p-5 rounded-xl shadow-2xs border border-gray-100 dark:border-slate-800 flex items-center justify-between transition-colors">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-semibold text-green-600 dark:text-emerald-400 uppercase tracking-wider">
                Purchased
              </p>
              <h3 className="text-lg sm:text-2xl font-bold text-green-600 dark:text-emerald-400 mt-0.5 sm:mt-1">{boughtCount}</h3>
            </div>
            <div className="bg-green-50 dark:bg-emerald-950/50 text-green-600 dark:text-emerald-400 p-2 sm:p-2.5 lg:p-3 rounded-full text-base sm:text-lg lg:text-xl shrink-0">
              <FiCheckCircle />
            </div>
          </div>
        </div>

        {/* 1-Line Natural Quick-Add + Store Progress */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-2xs border border-gray-100 dark:border-slate-800 space-y-3 transition-colors">
          <form onSubmit={handleQuickAddSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <FiZap className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-500 text-base pointer-events-none" />
              <input
                type="text"
                value={quickAddText}
                onChange={(e) => setQuickAddText(e.target.value)}
                placeholder='Quick add: e.g. "2 liters Milk", "12 Eggs", or "Fresh Spinach"...'
                aria-label="Quick add shopping item"
                className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
              />
            </div>
            <button
              type="submit"
              disabled={isQuickAdding || !quickAddText.trim()}
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition cursor-pointer disabled:opacity-45 shrink-0"
            >
              <FiPlus />
              <span>{isQuickAdding ? "Adding..." : "Quick Add"}</span>
            </button>
          </form>

          {totalCount > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                <span>Shopping Run Progress ({boughtCount} of {totalCount} in basket)</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{progressPercent}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-500 transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Add Item Form (Collapsible Card) */}
        {showAddForm && (
          <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl shadow-md border border-gray-200 dark:border-slate-800 transition-all space-y-4 animate-fadeIn">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-xl font-bold text-gray-800 dark:text-white">Add New Market Item</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  Specify details about the item needed for the kitchen
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                aria-label="Close form"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 text-lg cursor-pointer p-1"
              >
                <FiX />
              </button>
            </div>

            {/* Quick Staples */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                <FiZap className="text-amber-500" /> Quick fill:
              </span>
              {QUICK_SHOPPING_STAPLES.map((staple) => (
                <button
                  key={staple.name}
                  type="button"
                  onClick={() =>
                    setFormItem((prev) => ({
                      ...prev,
                      name: staple.name,
                      neededQuantity: String(staple.neededQuantity),
                      unit: staple.unit,
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-gray-700 dark:text-slate-200 transition cursor-pointer"
                >
                  + {staple.name}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddItemSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex flex-col space-y-1 md:col-span-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="name">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    required
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                    placeholder="e.g. Milk, Eggs, Flour"
                    onChange={handleInputChange}
                    value={formItem.name}
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="neededQuantity">
                    Needed Quantity
                  </label>
                  <input
                    type="number"
                    id="neededQuantity"
                    name="neededQuantity"
                    min="0.000001"
                    step="any"
                    required
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                    placeholder="Quantity"
                    onChange={handleInputChange}
                    value={formItem.neededQuantity}
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="unit">
                    Unit
                  </label>
                  <select
                    id="unit"
                    name="unit"
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                    onChange={handleInputChange}
                    value={formItem.unit}
                  >
                    {KITCHEN_UNITS.map((unit) => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col space-y-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="notes">
                  Notes (Brand, preference, or store)
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={2}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  placeholder="e.g. Whole milk only, organic if possible"
                  onChange={handleInputChange}
                  value={formItem.notes}
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-green-600 hover:bg-green-700 text-white font-semibold text-sm py-2 px-6 rounded-lg transition disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  {loading ? "Adding..." : "Add to List"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 text-sm font-semibold py-2 px-4 rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filter and Search Bar */}
        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-xl shadow-2xs border border-gray-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 transition-colors">
          {/* Search */}
          <div className="relative flex-1 w-full lg:max-w-md">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500 text-base pointer-events-none" />
            <input
              type="text"
              aria-label="Search shopping items"
              placeholder="Search shopping items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* List vs Store Aisles Mode */}
            <div className="flex items-center bg-gray-100 dark:bg-slate-800 p-1 rounded-xl transition-colors">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  viewMode === "list"
                    ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs"
                    : "text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-white"
                }`}
              >
                <FiList />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("aisles")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                  viewMode === "aisles"
                    ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs"
                    : "text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-white"
                }`}
              >
                <FiLayers />
                <span>Store Aisles</span>
              </button>
            </div>

            {/* Status Tabs */}
            <div className="flex items-center bg-gray-100 dark:bg-slate-800 p-1 rounded-xl flex-1 sm:flex-initial transition-colors">
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className={`flex-1 sm:flex-initial text-center px-3 py-2 text-xs font-semibold rounded-lg transition active:scale-95 cursor-pointer ${
                  filterStatus === "all"
                    ? "bg-white dark:bg-slate-700 text-gray-800 dark:text-white shadow-2xs"
                    : "text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-white"
                }`}
              >
                All ({totalCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("pending")}
                className={`flex-1 sm:flex-initial text-center px-3 py-2 text-xs font-semibold rounded-lg transition active:scale-95 cursor-pointer ${
                  filterStatus === "pending"
                    ? "bg-white dark:bg-slate-700 text-orange-600 dark:text-orange-400 shadow-2xs"
                    : "text-gray-500 dark:text-slate-400 hover:text-orange-600 dark:hover:text-orange-400"
                }`}
              >
                To Buy ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("bought")}
                className={`flex-1 sm:flex-initial text-center px-3 py-2 text-xs font-semibold rounded-lg transition active:scale-95 cursor-pointer ${
                  filterStatus === "bought"
                    ? "bg-white dark:bg-slate-700 text-green-600 dark:text-emerald-400 shadow-2xs"
                    : "text-gray-500 dark:text-slate-400 hover:text-green-600 dark:hover:text-emerald-400"
                }`}
              >
                Purchased ({boughtCount})
              </button>
            </div>

            {boughtCount > 0 && (
              <button
                type="button"
                onClick={() => setDeleteTarget({ mode: "clearBought", count: boughtCount })}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-900/60 px-3 py-2 rounded-xl transition cursor-pointer shrink-0"
              >
                <FiTrash2 className="text-xs" />
                <span>Clear Purchased ({boughtCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Shopping Items List */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-gray-100 dark:border-slate-800 overflow-hidden transition-colors">
          {loading && effectiveItems.length === 0 ? (
            <div className="p-4 sm:p-6 space-y-3">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 w-16 h-16 mx-auto rounded-full flex items-center justify-center text-3xl mb-4">
                <FaCartPlus />
              </div>
              <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                {searchTerm || filterStatus !== "all"
                  ? "No matching market items found"
                  : "Your market list is empty"}
              </h3>
              <p className="text-sm text-gray-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                {searchTerm || filterStatus !== "all"
                  ? "Try adjusting your search terms or filter to see more items."
                  : "Keep track of groceries, pantry essentials, and kitchen ingredients you need to buy."}
              </p>
              {!showAddForm && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mt-5 inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg shadow-sm transition cursor-pointer"
                >
                  <FiPlus className="text-base" /> Add First Item
                </button>
              )}
            </div>
          ) : viewMode === "aisles" ? (
            <div className="divide-y divide-gray-200 dark:divide-slate-800">
              {groupedByAisle.map(([aisle, aisleItems]) => (
                <div key={aisle} className="animate-fadeIn">
                  <div className="bg-slate-50/90 dark:bg-slate-800/60 px-4 sm:px-6 py-2.5 flex items-center justify-between border-b border-gray-100 dark:border-slate-800">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      {aisle}
                    </span>
                    <span className="text-[11px] font-bold text-gray-500 dark:text-slate-400">
                      {aisleItems.filter((i) => !i.isBought).length} to buy • {aisleItems.length} total
                    </span>
                  </div>
                  <div className="divide-y divide-gray-100 dark:divide-slate-800">
                    {aisleItems.map((item) => (
                      <div
                        key={item._id}
                        className={`p-3.5 sm:p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition hover:bg-gray-50 dark:hover:bg-slate-800/60 ${
                          item.isBought ? "bg-gray-50/60 dark:bg-slate-800/40 opacity-85" : "bg-white dark:bg-slate-900"
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleBought(item._id)}
                            className={`text-2xl transition p-1 rounded-full cursor-pointer shrink-0 active:scale-90 ${
                              item.isBought
                                ? "text-green-600 dark:text-emerald-400 hover:text-green-700 animate-checkPop"
                                : "text-gray-300 dark:text-slate-600 hover:text-green-500 dark:hover:text-emerald-400"
                            }`}
                            aria-label={item.isBought ? `Mark ${item.name} as needed` : `Mark ${item.name} as bought`}
                          >
                            {item.isBought ? (
                              <FiCheckCircle className="fill-green-100 dark:fill-emerald-950/60 text-green-600 dark:text-emerald-400" />
                            ) : (
                              <FiCircle />
                            )}
                          </button>
                          <div className="flex-1 min-w-0 pt-0.5 sm:pt-0">
                            <span className={`font-semibold text-sm sm:text-base transition break-words ${item.isBought ? "line-through text-gray-400 dark:text-slate-500" : "text-gray-900 dark:text-white"}`}>
                              {item.name}
                            </span>
                            {item.notes && <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5 truncate">Note: {item.notes}</p>}
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-2 pl-10 sm:pl-0 shrink-0">
                          {item.isBought && (
                            <button
                              type="button"
                              onClick={() => openRestockModal(item)}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-xl border border-emerald-200/90 dark:border-emerald-800/60 transition cursor-pointer"
                            >
                              <FiBox className="text-sm" /><span>Restock</span>
                            </button>
                          )}
                          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-900 dark:text-amber-300 whitespace-nowrap">
                            {item.neededQuantity} {item.unit}
                          </div>
                          <button type="button" onClick={() => handleOpenEditModal(item)} className="text-gray-400 hover:text-blue-600 p-2 rounded-xl cursor-pointer" aria-label={`Edit ${item.name}`}><FiEdit3 /></button>
                          <button type="button" onClick={() => setDeleteTarget({ mode: "single", itemId: item._id, itemName: item.name })} className="text-gray-400 hover:text-red-500 p-2 rounded-xl cursor-pointer" aria-label={`Delete ${item.name}`}><FiTrash2 /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-slate-800">
              {filteredItems.map((item) => (
                <div
                  key={item._id}
                  className={`p-3.5 sm:p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition hover:bg-gray-50 dark:hover:bg-slate-800/60 ${
                    item.isBought ? "bg-gray-50/60 dark:bg-slate-800/40 opacity-85" : "bg-white dark:bg-slate-900"
                  }`}
                >
                  {/* Left: Checkbox & Name */}
                  <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleBought(item._id)}
                      className={`text-2xl transition p-1 rounded-full cursor-pointer shrink-0 active:scale-90 ${
                        item.isBought
                          ? "text-green-600 dark:text-emerald-400 hover:text-green-700"
                          : "text-gray-300 dark:text-slate-600 hover:text-green-500 dark:hover:text-emerald-400"
                      }`}
                      title={item.isBought ? "Mark as needed" : "Mark as bought"}
                      aria-label={item.isBought ? `Mark ${item.name} as needed` : `Mark ${item.name} as bought`}
                    >
                      {item.isBought ? (
                        <FiCheckCircle className="fill-green-100 dark:fill-emerald-950/60 text-green-600 dark:text-emerald-400" />
                      ) : (
                        <FiCircle />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 pt-0.5 sm:pt-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`font-semibold text-sm sm:text-base transition break-words ${
                            item.isBought
                              ? "line-through text-gray-400 dark:text-slate-500"
                              : "text-gray-900 dark:text-white"
                          }`}
                        >
                          {item.name}
                        </span>

                        {item.isBought ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-green-100 dark:bg-emerald-950/60 text-green-700 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                            <FiCheck className="text-xs" /> Purchased
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-full">
                            To Buy
                          </span>
                        )}
                      </div>

                      {item.notes && (
                        <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 line-clamp-2 sm:truncate">
                          Note: {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions, Quantity, Timestamp & Delete */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-2.5 pl-10 sm:pl-0 shrink-0">
                    {item.isBought && (
                      <button
                        type="button"
                        onClick={() => openRestockModal(item)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-95 border border-emerald-200/90 dark:border-emerald-800/60 px-2.5 sm:px-3 py-1.5 rounded-xl transition shadow-2xs cursor-pointer hover-lift"
                        title="Add this purchased grocery into kitchen inventory"
                      >
                        <FiBox className="text-sm text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Restock</span>
                        <span className="hidden xl:inline">to Pantry</span>
                      </button>
                    )}

                    <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-2.5 sm:px-3 py-1 rounded-lg text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-300 whitespace-nowrap">
                      {item.neededQuantity} {item.unit}
                    </div>

                    <div className="hidden lg:flex items-center gap-1 text-xs text-gray-400 dark:text-slate-500 whitespace-nowrap">
                      <FiClock className="text-xs" />
                      <span>{formatDate(item.createdAt)}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="text-gray-400 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 active:scale-90 p-2 rounded-xl hover:bg-blue-50 dark:hover:bg-slate-800 transition cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                        title="Edit shopping item"
                        aria-label={`Edit ${item.name}`}
                      >
                        <FiEdit3 className="text-base" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ mode: "single", itemId: item._id, itemName: item.name })}
                        className="text-gray-400 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400 active:scale-90 p-2 rounded-xl hover:bg-red-50 dark:hover:bg-slate-800 transition cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                        title="Delete item"
                        aria-label={`Delete ${item.name}`}
                      >
                        <FiTrash2 className="text-base" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-slate-800 space-y-4 animate-modalPop">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center text-2xl mx-auto">
              <FiAlertTriangle />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {deleteTarget.mode === "single" ? "Remove Item?" : "Clear Purchased Items?"}
              </h3>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 leading-relaxed">
                {deleteTarget.mode === "single"
                  ? `Remove "${deleteTarget.itemName}" from your market list?`
                  : `Remove all ${deleteTarget.count} purchased ${deleteTarget.count === 1 ? "item" : "items"} from your market list?`}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-semibold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restock to Pantry Modal */}
      {restockModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-5 sm:p-7 shadow-2xl border border-gray-100 dark:border-slate-800 space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto my-auto overscroll-contain transition-colors animate-modalPop">
            <div className="flex items-start justify-between border-b border-gray-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 p-2.5 rounded-xl text-xl shadow-xs">
                  <FiBox />
                </div>
                <div>
                  <h3 className="text-xl font-bold font-serif text-gray-900 dark:text-white tracking-tight">
                    Add Back to Pantry?
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                    Stock <span className="font-semibold text-gray-800 dark:text-slate-200">"{restockModal.productName}"</span> into your kitchen inventory
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestockModal((prev) => ({ ...prev, isOpen: false }))}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 text-xl cursor-pointer p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition"
                title="Close"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleRestockSubmit(true); }} className="space-y-4">
              {restockError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{restockError}</p>}
              {restockModal.item?.pantryItemId && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                  This purchase will replenish its original pantry entry and keep your refill settings. If stock remains, the earlier expiry is kept.
                  <button
                    type="button"
                    onClick={() => setRestockModal((previous) => ({ ...previous, item: previous.item ? { ...previous.item, pantryItemId: undefined } : null }))}
                    className="mt-2 block min-h-11 font-bold underline underline-offset-2 cursor-pointer"
                  >
                    Create a separate entry instead
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Product Name</label>
                  <input
                    type="text"
                    required
                    value={restockModal.productName}
                    onChange={(e) => setRestockModal((p) => ({ ...p, productName: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Category</label>
                  <select
                    value={restockModal.category}
                    onChange={(e) => setRestockModal((p) => ({ ...p, category: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {KITCHEN_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Quantity</label>
                  <input
                    type="number"
                    min="0.000001"
                    step="any"
                    required
                    value={restockModal.quantity}
                    onChange={(e) => setRestockModal((p) => ({ ...p, quantity: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Unit</label>
                  <select
                    value={restockModal.unit}
                    onChange={(e) => setRestockModal((p) => ({ ...p, unit: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {KITCHEN_UNITS.map((unit) => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Location</label>
                  <select
                    value={restockModal.storageLocation}
                    onChange={(e) => setRestockModal((p) => ({ ...p, storageLocation: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {STORAGE_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-xl border border-slate-100 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-800 dark:text-slate-200 flex items-center gap-1.5">
                    <FiCalendar className="text-emerald-600 dark:text-emerald-400" />
                    Expiry Date
                  </label>
                  <span className="text-[11px] text-gray-400 dark:text-slate-500">Quick presets:</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EXPIRY_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setRestockModal((p) => ({ ...p, expiryDate: getFutureDateString(preset.days) }))}
                      className="py-1 px-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-600 border border-gray-200 dark:border-slate-600 hover:border-emerald-300 text-gray-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-400 transition shadow-2xs cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <input
                  type="date"
                  required
                  value={restockModal.expiryDate}
                  onChange={(e) => setRestockModal((p) => ({ ...p, expiryDate: e.target.value }))}
                  className="w-full bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 transition"
                />
              </div>

              <div className="flex flex-col space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Notes (Optional)</label>
                <input
                  type="text"
                  value={restockModal.notes}
                  placeholder="e.g. Crisp and fresh, stored in veggie bin"
                  onChange={(e) => setRestockModal((p) => ({ ...p, notes: e.target.value }))}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition"
                />
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-slate-800 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={isRestocking}
                  onClick={() => handleRestockSubmit(true)}
                  className="w-full py-2.5 px-4 rounded-xl text-white font-bold text-xs sm:text-sm bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 shadow-sm transition hover-lift flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FiCheck className="text-base stroke-3" />
                  <span>{isRestocking ? "Restocking..." : "Add to Pantry & Clear from Shopping List"}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isRestocking}
                    onClick={() => handleRestockSubmit(false)}
                    className="py-2 px-3 rounded-xl text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 font-semibold text-xs border border-emerald-200 dark:border-emerald-800/60 transition cursor-pointer disabled:opacity-50"
                  >
                    Add to Pantry & Keep in List
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestockModal((prev) => ({ ...prev, isOpen: false }))}
                    className="py-2 px-3 rounded-xl text-gray-600 dark:text-slate-300 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 font-semibold text-xs transition cursor-pointer"
                  >
                    Skip (Just Mark as Bought)
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Shopping Item Modal */}
      {editModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 sm:p-7 shadow-2xl border border-gray-100 dark:border-slate-800 space-y-4 sm:space-y-5 max-h-[90vh] overflow-y-auto my-auto overscroll-contain transition-colors animate-modalPop">
            <div className="flex items-start justify-between border-b border-gray-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 p-2.5 rounded-xl text-xl shadow-xs">
                  <FiEdit3 />
                </div>
                <div>
                  <h3 className="text-xl font-bold font-serif text-gray-900 dark:text-white tracking-tight">
                    Edit Market Item
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                    Update item details in your market list
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditModal((prev) => ({ ...prev, isOpen: false }))}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 text-xl cursor-pointer p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition"
                title="Close"
              >
                <FiX />
              </button>
            </div>

            {editItemError && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs px-3.5 py-2.5 rounded-xl">
                {editItemError}
              </div>
            )}

            <form onSubmit={handleSaveEditItem} className="space-y-4">
              <div className="flex flex-col space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editModal.name}
                  onChange={(e) => setEditModal((p) => ({ ...p, name: e.target.value }))}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  placeholder="e.g. Milk, Olive Oil"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Needed Quantity</label>
                  <input
                    type="number"
                    min="0.000001"
                    step="any"
                    required
                    value={editModal.neededQuantity}
                    onChange={(e) => setEditModal((p) => ({ ...p, neededQuantity: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Unit</label>
                  <select
                    value={editModal.unit}
                    onChange={(e) => setEditModal((p) => ({ ...p, unit: e.target.value }))}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {KITCHEN_UNITS.map((unit) => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-slate-300">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={editModal.notes}
                  onChange={(e) => setEditModal((p) => ({ ...p, notes: e.target.value }))}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  placeholder="e.g. Brand, store, or special instructions"
                />
              </div>

              <div className="pt-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditModal((prev) => ({ ...prev, isOpen: false }))}
                  className="py-2.5 px-4 rounded-xl text-gray-600 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-semibold text-xs sm:text-sm transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingItem}
                  className="py-2.5 px-5 rounded-xl text-white font-bold text-xs sm:text-sm bg-blue-600 hover:bg-blue-700 shadow-sm transition hover-lift cursor-pointer disabled:opacity-50"
                >
                  {isUpdatingItem ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddItemsToShoppingCart;
