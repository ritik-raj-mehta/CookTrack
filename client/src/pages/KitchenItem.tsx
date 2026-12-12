import { Modal } from "antd";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { CiFilter, CiSearch } from "react-icons/ci";
import { FiCodesandbox, FiRotateCcw, FiX } from "react-icons/fi";
import type { AppDispatch, RootState } from "../stores/store";
import {
  addItemsToShoppingCart,
  fetchAllKitchenItemsByKitchenId,
  fetchShoppingItems,
  logItemAction,
  updateKitchenItem,
} from "../stores/slices/KitchenSlice";
import ItemCard from "../components/ItemCard";
import UseItemModal from "../components/UseItemModal";
import StockSettingsFields from "../components/StockSettingsFields";
import { expiryDays, getThreshold, refillQuantity } from "../utils/inventory";
import ThemeToggle from "../components/ThemeToggle";
import {
  KITCHEN_CATEGORIES,
  KITCHEN_UNITS,
  STORAGE_LOCATIONS,
  normalizeDateInputValue,
} from "../constants/kitchenOptions";
import type { ItemsTypes } from "../types/KitchenTypes";

type StatusFilter = "all" | "in" | "low" | "out" | "expiring" | "expired";
type SortMode = "expiry" | "name" | "quantity" | "newest";

const VALID_STATUS_FILTERS: StatusFilter[] = ["all", "in", "low", "out", "expiring", "expired"];

const KitchenItem = () => {
  const { kitchenItems, loading } = useSelector((state: RootState) => state.kitchen);
  const { kitchenId } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch<AppDispatch>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilterParam = searchParams.get("filter") as StatusFilter | null;
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialFilterParam && VALID_STATUS_FILTERS.includes(initialFilterParam) ? initialFilterParam : "all"
  );
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("search") || "");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("expiry");
  const [shoppingNotification, setShoppingNotification] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<{
    itemId: string;
    productName: string;
    previousQuantity: number;
    message: string;
  } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const param = searchParams.get("filter") as StatusFilter | null;
    if (param && VALID_STATUS_FILTERS.includes(param)) {
      setStatusFilter(param);
    }
    const searchQuery = searchParams.get("search");
    if (searchQuery !== null) {
      setSearchTerm(searchQuery);
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const handleQuickAdjust = async (item: ItemsTypes, delta: number) => {
    if (!item._id) return;
    const prevQty = Number(item.quantity);
    if (delta < 0) {
      const used = Math.min(prevQty, Math.abs(delta));
      if (used <= 0) return;
      await dispatch(
        logItemAction({
          itemId: item._id,
          action: "consumed",
          quantityUsed: used,
          unit: item.unit,
          notes: "Quick stepper adjustment",
        })
      ).unwrap();
      setUndoToast({
        itemId: item._id,
        productName: item.productName,
        previousQuantity: prevQty,
        message: `Used ${used} ${item.unit} of ${item.productName}`,
      });
    } else {
      const nextQty = Number((prevQty + delta).toFixed(6));
      await dispatch(
        updateKitchenItem({
          itemId: item._id,
          data: { quantity: nextQty },
        })
      ).unwrap();
      setUndoToast({
        itemId: item._id,
        productName: item.productName,
        previousQuantity: prevQty,
        message: `Added ${delta} ${item.unit} to ${item.productName}`,
      });
    }
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = setTimeout(() => setUndoToast(null), 5000);
  };

  const handleUndoAdjust = async () => {
    if (!undoToast) return;
    const target = undoToast;
    setUndoToast(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    await dispatch(
      updateKitchenItem({
        itemId: target.itemId,
        data: { quantity: target.previousQuantity },
      })
    ).unwrap();
  };

  const handleStatusTabChange = (next: StatusFilter) => {
    setStatusFilter(next);
    if (next === "all") {
      searchParams.delete("filter");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ filter: next }, { replace: true });
    }
  };

  // Add low/out-of-stock item to shopping list
  const handleAddToShoppingList = async (item: ItemsTypes) => {
    try {
      await dispatch(
        addItemsToShoppingCart({
          name: item.productName,
          pantryItemId: item._id,
          neededQuantity: refillQuantity(item),
          unit: item.unit || "Pieces",
          notes: `Restock needed for ${item.productName} (${item.category || "Pantry"})`,
        })
      ).unwrap();
      setShoppingNotification(`Added "${item.productName}" to market list!`);
      setTimeout(() => setShoppingNotification(null), 3500);
    } catch (err) {
      console.error("Failed to add to shopping list:", err);
      throw err;
    }
  };

  // Delete / Use Confirmation Popup State
  const [itemToDelete, setItemToDelete] = useState<ItemsTypes | null>(null);

  // Edit Item Popup State
  const [itemToEdit, setItemToEdit] = useState<ItemsTypes | null>(null);
  const [editFormData, setEditFormData] = useState<{
    productName: string;
    category: string;
    quantity: string;
    unit: string;
    storageLocation: string;
    expiryDate: string;
    notes: string;
    lowStockThreshold: number;
    refillTarget: number;
  }>({
    productName: "",
    category: "Pantry Items",
    quantity: "1",
    unit: "Pieces",
    storageLocation: "Pantry",
    expiryDate: "",
    notes: "",
    lowStockThreshold: 2,
    refillTarget: 5,
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (kitchenId) {
      dispatch(fetchAllKitchenItemsByKitchenId());
      dispatch(fetchShoppingItems());
    }
  }, [dispatch, kitchenId]);

  const handleDeleteTrigger = (item: ItemsTypes) => {
    setItemToDelete(item);
  };

  const handleEditTrigger = (item: ItemsTypes) => {
    setItemToEdit(item);
    setEditFormData({
      productName: item.productName || "",
      category: item.category || "Pantry Items",
      quantity: String(item.quantity ?? 1),
      unit: item.unit || "Pieces",
      storageLocation: item.storageLocation || "Pantry",
      expiryDate: normalizeDateInputValue(item.expiryDate),
      notes: item.notes || "",
      lowStockThreshold: item.lowStockThreshold ?? 2,
      refillTarget: item.refillTarget ?? 5,
    });
    setEditError(null);
  };

  const handleEditInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!itemToEdit?._id) return;

    if (!editFormData.productName.trim()) {
      setEditError("Product name cannot be empty.");
      return;
    }

    const numericQty = Number(editFormData.quantity);
    if (!Number.isFinite(numericQty) || numericQty < 0) {
      setEditError("Enter a valid non-negative quantity.");
      return;
    }

    if (editFormData.refillTarget <= editFormData.lowStockThreshold) {
      setEditError("Refill target must be greater than the low-stock reminder level.");
      return;
    }

    setIsUpdating(true);
    setEditError(null);

    try {
      await dispatch(
        updateKitchenItem({
          itemId: itemToEdit._id,
          data: {
            productName: editFormData.productName.trim(),
            category: editFormData.category,
            quantity: numericQty,
            unit: editFormData.unit,
            storageLocation: editFormData.storageLocation,
            expiryDate: editFormData.expiryDate,
            notes: editFormData.notes,
            lowStockThreshold: editFormData.lowStockThreshold,
            refillTarget: editFormData.refillTarget,
          },
        })
      ).unwrap();

      setItemToEdit(null);
    } catch (err) {
      setEditError(typeof err === "string" ? err : "Failed to update item.");
    } finally {
      setIsUpdating(false);
    }
  };

  const items = useMemo(() => (Array.isArray(kitchenItems) ? kitchenItems : []), [kitchenItems]);

  const statusCounts = useMemo(() => {
    let inCount = 0;
    let lowCount = 0;
    let outCount = 0;
    let expiringCount = 0;
    let expiredCount = 0;
    for (const item of items) {
      const qty = Number(item.quantity);
      const days = expiryDays(item.expiryDate);
      if (qty === 0) outCount += 1;
      if (qty <= getThreshold(item)) lowCount += 1;
      else inCount += 1;
      if (qty > 0 && days !== null && days >= 0 && days <= 7) expiringCount += 1;
      if (qty > 0 && days !== null && days < 0) expiredCount += 1;
    }
    return { all: items.length, in: inCount, low: lowCount, out: outCount, expiring: expiringCount, expired: expiredCount };
  }, [items]);

  const uniqueLocations = useMemo(() => {
    const base = new Set<string>(STORAGE_LOCATIONS);
    items.forEach((item) => {
      if (item.storageLocation) base.add(item.storageLocation);
    });
    return Array.from(base);
  }, [items]);

  const filteredItems = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    const matched = items.filter((item: ItemsTypes) => {
      const pName = (item.productName || "").toLowerCase();
      const cat = (item.category || "").toLowerCase();
      const loc = (item.storageLocation || "").toLowerCase();
      const notes = (item.notes || "").toLowerCase();

      const matchesSearch = !search || pName.includes(search) || cat.includes(search) || loc.includes(search) || notes.includes(search);
      const matchesCategory = !categoryFilter || item.category === categoryFilter;
      const matchesUnit = !unitFilter || (item.unit || "").toLowerCase() === unitFilter.toLowerCase();
      const matchesLocation = !locationFilter || (item.storageLocation || "Pantry") === locationFilter;

      const qty = Number(item.quantity);
      const days = expiryDays(item.expiryDate);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "in" && qty > getThreshold(item)) ||
        (statusFilter === "low" && qty <= getThreshold(item)) ||
        (statusFilter === "out" && qty === 0) ||
        (statusFilter === "expiring" && qty > 0 && days !== null && days >= 0 && days <= 7) ||
        (statusFilter === "expired" && qty > 0 && days !== null && days < 0);

      return matchesSearch && matchesCategory && matchesUnit && matchesLocation && matchesStatus;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "name") return (a.productName || "").localeCompare(b.productName || "");
      if (sortBy === "quantity") return Number(a.quantity) - Number(b.quantity);
      if (sortBy === "newest") {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      // expiry: soonest first, undated last
      const da = expiryDays(a.expiryDate);
      const db = expiryDays(b.expiryDate);
      if (da === null && db === null) return (a.productName || "").localeCompare(b.productName || "");
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db || (a.productName || "").localeCompare(b.productName || "");
    });
  }, [items, searchTerm, categoryFilter, unitFilter, locationFilter, statusFilter, sortBy]);

  const hasActiveFilters = Boolean(searchTerm || categoryFilter || unitFilter || locationFilter || statusFilter !== "all");

  const clearAllFilters = () => {
    setSearchTerm("");
    setCategoryFilter("");
    setUnitFilter("");
    setLocationFilter("");
    handleStatusTabChange("all");
  };

  const editStorageOptions = useMemo(() => {
    const list = new Set<string>(STORAGE_LOCATIONS);
    if (editFormData.storageLocation) list.add(editFormData.storageLocation);
    return Array.from(list);
  }, [editFormData.storageLocation]);

  return (
    <div className="w-full max-w-full bg-slate-50 dark:bg-slate-950 min-h-screen relative overflow-x-hidden transition-colors">
      {/* HEADER */}
      <div className="bg-white dark:bg-slate-900 py-3 sm:py-4 border-b border-gray-100 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors">
        <div className="flex gap-2.5 sm:gap-3 items-center min-w-0">
          <div className="bg-emerald-100 dark:bg-emerald-950/60 text-xl sm:text-2xl p-2 sm:p-2.5 rounded-xl text-emerald-800 dark:text-emerald-400 shrink-0">
            <FiCodesandbox />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white tracking-tight truncate">
              Pantry Inventory
            </h1>
            <p className="text-xs sm:text-sm font-medium text-gray-500 dark:text-slate-400">
              Showing {filteredItems.length} of {items.length} {items.length === 1 ? "item" : "items"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden md:flex items-center shrink-0">
            <ThemeToggle />
          </div>
          <NavLink
            className="flex-1 sm:flex-initial bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 active:scale-95 text-white py-2.5 px-4 rounded-xl shadow-xs font-bold text-xs sm:text-sm transition hover-lift text-center"
            to="/additemstokitchen"
          >
            + Restock Item
          </NavLink>
        </div>
      </div>

      <div className="px-3 sm:px-6 lg:px-8 py-2">
        {/* FILTER BOX */}
        <div className="bg-white dark:bg-slate-900 my-3 sm:my-6 font-semibold p-3.5 sm:p-6 rounded-2xl space-y-4 shadow-2xs border border-gray-100 dark:border-slate-800 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
              <CiFilter className="text-xl sm:text-2xl text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base sm:text-lg font-bold">Filter & Search</h3>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <FiRotateCcw className="text-xs" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          {/* Quick Stock Status Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {([
              { id: "all", label: "All", count: statusCounts.all },
              { id: "in", label: "In Stock", count: statusCounts.in },
              { id: "low", label: "Low Stock", count: statusCounts.low },
              { id: "out", label: "Out of Stock", count: statusCounts.out },
              { id: "expiring", label: "Expiring Soon", count: statusCounts.expiring },
              { id: "expired", label: "Expired", count: statusCounts.expired },
            ] as const).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => handleStatusTabChange(pill.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 border ${
                  statusFilter === pill.id
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300"
                }`}
              >
                <span>{pill.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusFilter === pill.id ? "bg-white/20 text-white" : "bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300"}`}>
                  {pill.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col xl:flex-row gap-2.5 sm:gap-3">
            {/* Search */}
            <div className="bg-gray-50 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 sm:py-2.5 flex items-center space-x-2 flex-1 focus-within:border-emerald-600 focus-within:bg-white dark:focus-within:bg-slate-800 focus-within:ring-1 focus-within:ring-emerald-600 transition">
              <CiSearch className="text-lg sm:text-xl text-gray-500 dark:text-slate-400 shrink-0" />
              <input
                type="text"
                aria-label="Search pantry items"
                className="outline-none w-full bg-transparent text-xs sm:text-sm font-normal text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-slate-500"
                placeholder="Search by product name, category, location, or notes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
              {/* Category Filter */}
              <select
                aria-label="Filter by category"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition text-gray-700 dark:text-slate-200 font-medium truncate"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {KITCHEN_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              {/* Location Filter */}
              <select
                aria-label="Filter by storage location"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition text-gray-700 dark:text-slate-200 font-medium truncate"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
              >
                <option value="">All Locations</option>
                {uniqueLocations.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>

              {/* Unit Filter */}
              <select
                aria-label="Filter by unit"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition text-gray-700 dark:text-slate-200 font-medium truncate"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
              >
                <option value="">All Units</option>
                {KITCHEN_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{unit}</option>
                ))}
              </select>

              {/* Sort */}
              <select
                aria-label="Sort pantry items"
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition text-gray-700 dark:text-slate-200 font-medium truncate"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
              >
                <option value="expiry">Sort: Expiry Soonest</option>
                <option value="name">Sort: Name (A–Z)</option>
                <option value="quantity">Sort: Lowest Stock</option>
                <option value="newest">Sort: Newest Added</option>
              </select>
            </div>
          </div>
        </div>

        {/* PRODUCT LIST */}
        <div className="my-6">
          {shoppingNotification && (
            <div className="mb-4 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-md flex items-center justify-between text-sm font-semibold animate-fadeIn">
              <span>{shoppingNotification}</span>
              <NavLink
                to="/additemstoshoppingcart"
                className="underline text-emerald-100 hover:text-white ml-3 text-xs shrink-0"
              >
                View Market List →
              </NavLink>
            </div>
          )}

          {loading && items.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div key={idx} className="h-56 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 p-10 sm:p-12 text-center rounded-2xl shadow-sm text-slate-500 dark:text-slate-400 border border-gray-100 dark:border-slate-800 transition-colors">
              <FiCodesandbox className="text-4xl text-emerald-500/70 mx-auto mb-3" />
              <p className="text-lg font-bold text-gray-800 dark:text-white">No pantry items found</p>
              <p className="text-sm mt-1 max-w-md mx-auto">
                {hasActiveFilters
                  ? "Try adjusting or clearing your filters to see more items."
                  : "Start stocking your kitchen by adding items to your pantry inventory."}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                )}
                <NavLink
                  to="/additemstokitchen"
                  className="inline-block bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm hover:bg-emerald-700 transition"
                >
                  + Add Pantry Item
                </NavLink>
              </div>
            </div>
          ) : (
            <ItemCard
              productData={filteredItems}
              onDelete={handleDeleteTrigger}
              onEdit={handleEditTrigger}
              onAddToShoppingList={handleAddToShoppingList}
              onQuickAdjust={handleQuickAdjust}
            />
          )}
        </div>
      </div>

      {/* FLOATING 5-SECOND UNDO TOAST */}
      {undoToast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 bg-slate-900 dark:bg-slate-800 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3 text-xs sm:text-sm animate-toastSlide max-w-sm"
        >
          <span className="font-medium truncate">{undoToast.message}</span>
          <button
            type="button"
            onClick={handleUndoAdjust}
            className="text-emerald-400 hover:text-emerald-300 font-bold uppercase tracking-wider text-xs px-2 py-1 rounded-lg hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => setUndoToast(null)}
            aria-label="Dismiss undo notice"
            className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* FINISH / CONSUME OR REMOVE MODAL */}
      {itemToDelete && <UseItemModal key={itemToDelete._id} item={itemToDelete} allowDelete onClose={() => setItemToDelete(null)} />}

      {/* EDIT ITEM POPUP MODAL */}
      {itemToEdit && (
        <Modal
          open
          title="Edit pantry item"
          onCancel={() => { if (!isUpdating) setItemToEdit(null); }}
          footer={null}
          centered
          width={540}
          closable={!isUpdating}
          keyboard={!isUpdating}
          maskClosable={!isUpdating}
          styles={{ body: { maxHeight: "75dvh", overflowY: "auto" } }}
        >
          <div className="space-y-4 pt-3">
            {editError && (
              <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-sm px-4 py-2.5 rounded-lg">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {/* Product Name */}
              <div className="flex flex-col space-y-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-productName">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="edit-productName"
                  name="productName"
                  required
                  value={editFormData.productName}
                  onChange={handleEditInputChange}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  placeholder="e.g. Basmati Rice, Olive Oil"
                />
              </div>

              {/* Category & Storage Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col space-y-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-category">
                    Category
                  </label>
                  <select
                    id="edit-category"
                    name="category"
                    value={editFormData.category}
                    onChange={handleEditInputChange}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {KITCHEN_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-storageLocation">
                    Storage Location
                  </label>
                  <select
                    id="edit-storageLocation"
                    name="storageLocation"
                    value={editFormData.storageLocation}
                    onChange={handleEditInputChange}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {editStorageOptions.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                </div>
              </div>

              <StockSettingsFields
                threshold={editFormData.lowStockThreshold}
                target={editFormData.refillTarget}
                unit={editFormData.unit}
                onChange={(field, value) => setEditFormData((previous) => ({ ...previous, [field]: value }))}
              />

              {/* Quantity & Unit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col space-y-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-quantity">
                    Quantity
                  </label>
                  <input
                    type="number"
                    id="edit-quantity"
                    name="quantity"
                    min="0"
                    step="any"
                    required
                    value={editFormData.quantity}
                    onChange={handleEditInputChange}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                    placeholder="Enter quantity"
                  />
                </div>

                <div className="flex flex-col space-y-1">
                  <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-unit">
                    Unit
                  </label>
                  <select
                    id="edit-unit"
                    name="unit"
                    value={editFormData.unit}
                    onChange={handleEditInputChange}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    {KITCHEN_UNITS.map((unit) => (
                      <option key={unit} value={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Expiry Date */}
              <div className="flex flex-col space-y-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-expiryDate">
                  Expiry Date
                </label>
                <input
                  type="date"
                  id="edit-expiryDate"
                  name="expiryDate"
                  value={editFormData.expiryDate}
                  onChange={handleEditInputChange}
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                />
              </div>

              {/* Notes */}
              <div className="flex flex-col space-y-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-slate-300" htmlFor="edit-notes">
                  Notes
                </label>
                <textarea
                  id="edit-notes"
                  name="notes"
                  rows={2}
                  value={editFormData.notes || ""}
                  onChange={handleEditInputChange}
                  placeholder="Optional details or brand notes..."
                  className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center gap-3 pt-3 border-t border-gray-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setItemToEdit(null)}
                  disabled={isUpdating}
                  className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-semibold text-sm rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex-1 py-2.5 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold text-sm rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
                >
                  {isUpdating ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default KitchenItem;
