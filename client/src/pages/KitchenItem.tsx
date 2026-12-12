import { Modal } from "antd";
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { CiFilter, CiSearch } from "react-icons/ci";
import { FiCodesandbox } from "react-icons/fi";
import type { AppDispatch, RootState } from "../stores/store";
import {
  addItemsToShoppingCart,
  fetchAllKitchenItemsByKitchenId,
  fetchShoppingItems,
  updateKitchenItem,
} from "../stores/slices/KitchenSlice";
import ItemCard from "../components/ItemCard";
import UseItemModal from "../components/UseItemModal";
import StockSettingsFields from "../components/StockSettingsFields";
import { refillQuantity } from "../utils/inventory";
import ThemeToggle from "../components/ThemeToggle";
import type { ItemsTypes } from "../types/KitchenTypes";

const KitchenItem = () => {
  const { kitchenItems } = useSelector((state: RootState) => state.kitchen);
  const { kitchenId } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch<AppDispatch>();

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [shoppingNotification, setShoppingNotification] = useState<string | null>(null);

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

  // Delete Confirmation Popup State
  const [itemToDelete, setItemToDelete] = useState<ItemsTypes | null>(null);

  // Edit Item Popup State
  const [itemToEdit, setItemToEdit] = useState<ItemsTypes | null>(null);
  const [editFormData, setEditFormData] = useState<ItemsTypes>({
    productName: "",
    category: "",
    quantity: 0,
    unit: "Pieces",
    storageLocation: "",
    expiryDate: "",
    notes: "",
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (kitchenId) {
      dispatch(fetchAllKitchenItemsByKitchenId());
      dispatch(fetchShoppingItems());
    }
  }, [dispatch, kitchenId]);

  // Handle Delete Trigger (Opens Popup)
  const handleDeleteTrigger = (item: ItemsTypes) => {
    setItemToDelete(item);
  };

  // Handle Edit Trigger (Opens Edit Popup)
  const handleEditTrigger = (item: ItemsTypes) => {
    setItemToEdit(item);
    setEditFormData({
      _id: item._id,
      productName: item.productName || "",
      category: item.category || "Pantry Items",
      quantity: item.quantity ?? 1,
      unit: item.unit || "Pieces",
      storageLocation: item.storageLocation || "Pantry",
      expiryDate: item.expiryDate || "",
      notes: item.notes || "",
      lowStockThreshold: item.lowStockThreshold ?? 2,
      refillTarget: item.refillTarget ?? 5,
    });
    setEditError(null);
  };

  // Handle Edit Form Field Change
  const handleEditInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({
      ...prev,
      [name]: ["quantity", "lowStockThreshold", "refillTarget"].includes(name) ? (value === "" ? 0 : Number(value)) : value,
    }));
  };

  // Submit Edit Form
  const handleSaveEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!itemToEdit?._id) return;

    if (!editFormData.productName.trim()) {
      setEditError("Product name cannot be empty.");
      return;
    }

    setIsUpdating(true);
    setEditError(null);

    try {
      await dispatch(
        updateKitchenItem({
          itemId: itemToEdit._id,
          data: {
            ...editFormData,
            productName: editFormData.productName.trim(),
            quantity: Number(editFormData.quantity) || 0,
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

  // ---------- FILTER LOGIC ----------
  const items = Array.isArray(kitchenItems) ? kitchenItems : [];
  const filteredItems = items.filter((item: ItemsTypes) => {
    const pName = (item.productName || "").toLowerCase();
    const cat = (item.category || "").toLowerCase();
    const search = searchTerm.trim().toLowerCase();

    const matchesSearch = !search || pName.includes(search) || cat.includes(search);
    const matchesCategory = !categoryFilter || item.category === categoryFilter;
    const matchesUnit =
      !unitFilter || (item.unit || "").toLowerCase() === unitFilter.toLowerCase();

    return matchesSearch && matchesCategory && matchesUnit;
  });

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
              Items in Pantry ({filteredItems.length})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="hidden md:flex items-center shrink-0">
            <ThemeToggle />
          </div>
          <NavLink
            className="self-stretch sm:self-auto bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 active:scale-95 text-white py-2.5 px-4 rounded-xl shadow-xs font-bold text-xs sm:text-sm transition hover-lift text-center"
            to="/additemstokitchen"
          >
            + Restock Item
          </NavLink>
        </div>
      </div>

      <div className="px-3 sm:px-6 lg:px-8 py-2">
        {/* FILTER BOX */}
        <div className="bg-white dark:bg-slate-900 my-3 sm:my-6 font-semibold p-3.5 sm:p-6 rounded-2xl space-y-3 sm:space-y-4 shadow-2xs border border-gray-100 dark:border-slate-800 transition-colors">
          <div className="flex items-center space-x-2 text-slate-800 dark:text-slate-200">
            <CiFilter className="text-xl sm:text-2xl text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base sm:text-lg font-bold">Filter & Search</h3>
          </div>

          <div className="flex flex-col lg:flex-row gap-2.5 sm:gap-4">
            {/* Search */}
            <div className="bg-gray-50 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 sm:py-2.5 flex items-center space-x-2 flex-1 focus-within:border-emerald-600 focus-within:bg-white dark:focus-within:bg-slate-800 focus-within:ring-1 focus-within:ring-emerald-600 transition">
              <CiSearch className="text-lg sm:text-xl text-gray-500 dark:text-slate-400 shrink-0" />
              <input
                type="text"
                className="outline-none w-full bg-transparent text-xs sm:text-sm font-normal text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-slate-500"
                placeholder="Search by product name or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2 sm:gap-3">
              {/* Category Filter */}
              <select
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition text-gray-700 dark:text-slate-200 font-medium truncate"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                <option value="Fruits & Vegetable">Fruits & Vegetable</option>
                <option value="Dairy & Eggs">Dairy & Eggs</option>
                <option value="Meat & Poultry">Meat & Poultry</option>
                <option value="Seafood">Seafood</option>
                <option value="Pantry Items">Pantry Items</option>
                <option value="Frozen Fruits">Frozen Fruits</option>
                <option value="Beverages">Beverages</option>
                <option value="Snacks">Snacks</option>
                <option value="Condiment & Sauces">Condiment & Sauces</option>
                <option value="Baking Supplies">Baking Supplies</option>
              </select>

              {/* Unit Filter */}
              <select
                className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5 sm:px-3 py-2 text-xs sm:text-sm outline-none focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-800 transition text-gray-700 dark:text-slate-200 font-medium truncate"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
              >
                <option value="">All Units</option>
                <option value="Pieces">Pieces</option>
                <option value="kg">kg</option>
                <option value="grams">grams</option>
                <option value="liters">liters</option>
                <option value="ml">ml</option>
                <option value="cups">cups</option>
                <option value="cans">cans</option>
                <option value="bottles">bottles</option>
                <option value="package">package</option>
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
                className="underline text-emerald-100 hover:text-white ml-3 text-xs"
              >
                View Shopping List →
              </NavLink>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 p-12 text-center rounded-xl shadow-sm text-slate-500 dark:text-slate-400 border border-gray-100 dark:border-slate-800 transition-colors">
              <p className="text-lg font-medium text-gray-800 dark:text-white">No items found</p>
              <p className="text-sm mt-1">
                Try adjusting your filters or search term, or add new items to your kitchen.
              </p>
              <NavLink
                to="/additemstokitchen"
                className="inline-block mt-4 bg-green-500 text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-green-600"
              >
                Add Your First Item
              </NavLink>
            </div>
          ) : (
            <ItemCard
              productData={filteredItems}
              onDelete={handleDeleteTrigger}
              onEdit={handleEditTrigger}
              onAddToShoppingList={handleAddToShoppingList}
            />
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* FINISH / CONSUME OR REMOVE MODAL                                          */}
      {/* ========================================================================= */}
      {itemToDelete && <UseItemModal key={itemToDelete._id} item={itemToDelete} allowDelete onClose={() => setItemToDelete(null)} />}

      {/* ========================================================================= */}
      {/* EDIT ITEM POPUP MODAL                                                     */}
      {/* ========================================================================= */}
      {itemToEdit && (
        <Modal open title="Edit pantry item" onCancel={() => { if (!isUpdating) setItemToEdit(null); }} footer={null} centered width={540} closable={!isUpdating} keyboard={!isUpdating} maskClosable={!isUpdating} styles={{ body: { maxHeight: '75dvh', overflowY: 'auto' } }}>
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
                    <option value="Fruits & Vegetable">Fruits & Vegetable</option>
                    <option value="Dairy & Eggs">Dairy & Eggs</option>
                    <option value="Meat & Poultry">Meat & Poultry</option>
                    <option value="Seafood">Seafood</option>
                    <option value="Pantry Items">Pantry Items</option>
                    <option value="Frozen Fruits">Frozen Fruits</option>
                    <option value="Beverages">Beverages</option>
                    <option value="Snacks">Snacks</option>
                    <option value="Condiment & Sauces">Condiment & Sauces</option>
                    <option value="Baking Supplies">Baking Supplies</option>
                  </select>
                </div>

                <div className="flex flex-col space-y-1">
                  <label
                    className="text-sm font-semibold text-gray-700 dark:text-slate-300"
                    htmlFor="edit-storageLocation"
                  >
                    Storage Location
                  </label>
                  <select
                    id="edit-storageLocation"
                    name="storageLocation"
                    value={editFormData.storageLocation}
                    onChange={handleEditInputChange}
                    className="bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-green-600 focus:bg-white dark:focus:bg-slate-800 transition"
                  >
                    <option value="Pantry">Pantry</option>
                    <option value="Refrigerator">Refrigerator</option>
                    <option value="Fridge">Fridge</option>
                    <option value="Counter">Counter</option>
                    <option value="Cupboard">Cupboard</option>
                    <option value="Wine Rack">Wine Rack</option>
                    <option value="Freezer">Freezer</option>
                    <option value="Spice Rack">Spice Rack</option>
                    <option value="Kitchen Cabinet">Kitchen Cabinet</option>
                    <option value="Countertop">Countertop</option>
                  </select>
                </div>
              </div>

              <StockSettingsFields threshold={editFormData.lowStockThreshold ?? 2} target={editFormData.refillTarget ?? 5} unit={editFormData.unit} onChange={(field, value) => setEditFormData(previous => ({ ...previous, [field]: value }))} />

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
                    value={editFormData.quantity ?? ""}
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
                    <option value="Pieces">Pieces</option>
                    <option value="kg">kg</option>
                    <option value="grams">grams</option>
                    <option value="liters">liters</option>
                    <option value="ml">ml</option>
                    <option value="cups">cups</option>
                    <option value="cans">cans</option>
                    <option value="bottles">bottles</option>
                    <option value="package">package</option>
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
