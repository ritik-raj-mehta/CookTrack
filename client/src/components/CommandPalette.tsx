import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  FiActivity,
  FiArrowRight,
  FiCalendar,
  FiCodesandbox,
  FiCommand,
  FiPlus,
  FiSearch,
  FiShoppingBag,
  FiX,
} from "react-icons/fi";
import { FaCartPlus, FaHome } from "react-icons/fa";
import { FaPeopleGroup, FaCrown } from "react-icons/fa6";
import { LuChefHat } from "react-icons/lu";
import type { AppDispatch, RootState } from "../stores/store";
import { addItemsToShoppingCart } from "../stores/slices/KitchenSlice";

type CommandItem = {
  id: string;
  group: "Pages" | "Pantry Items" | "Market List" | "Quick Action";
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  action: () => void;
};

export default function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { role, user } = useSelector((state: RootState) => state.auth);
  const { kitchenData, kitchenItems, shoppingItems } = useSelector(
    (state: RootState) => state.kitchen
  );

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [quickStatus, setQuickStatus] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isSuperAdmin =
    role === "SuperAdmin" ||
    (user?.email && user.email.toLowerCase() === "ritikmehta9835@gmail.com");

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setQuickStatus(null);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const pantrySource = useMemo(
    () =>
      kitchenItems && kitchenItems.length > 0
        ? kitchenItems
        : kitchenData?.kitchenItemIds || [],
    [kitchenItems, kitchenData]
  );

  const results = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const pages: CommandItem[] = [
      { id: "p-hub", group: "Pages", title: "Kitchen Hub", subtitle: "Overview, Eat First shelf & quick metrics", icon: <FaHome className="text-emerald-500" />, action: () => { navigate("/dashboard"); onClose(); } },
      { id: "p-pantry", group: "Pages", title: "Pantry Inventory", subtitle: "Browse, filter, edit & consume pantry stock", icon: <FiCodesandbox className="text-amber-500" />, action: () => { navigate("/kitchenitems"); onClose(); } },
      { id: "p-restock", group: "Pages", title: "Restock Pantry", subtitle: "Add new groceries & expiry dates", icon: <FiPlus className="text-green-500" />, action: () => { navigate("/additemstokitchen"); onClose(); } },
      { id: "p-market", group: "Pages", title: "Market List", subtitle: "Collaborative grocery list & PDF export", icon: <FaCartPlus className="text-blue-500" />, action: () => { navigate("/additemstoshoppingcart"); onClose(); } },
      { id: "p-recipes", group: "Pages", title: "What Can I Cook?", subtitle: "Pantry-matched recipes & family cookbook", icon: <LuChefHat className="text-emerald-500" />, action: () => { navigate("/recipes"); onClose(); } },
      { id: "p-planner", group: "Pages", title: "Weekly Meal Planner", subtitle: "Monday–Sunday table & shortage summary", icon: <FiCalendar className="text-teal-500" />, action: () => { navigate("/meal-planner"); onClose(); } },
      { id: "p-insights", group: "Pages", title: "Kitchen Insights", subtitle: "Food waste stats, savings & eco-score", icon: <FiActivity className="text-cyan-500" />, action: () => { navigate("/insights"); onClose(); } },
      { id: "p-crew", group: "Pages", title: "Kitchen Crew", subtitle: "Members, invite code & admin controls", icon: <FaPeopleGroup className="text-indigo-500" />, action: () => { navigate("/kitchenmembers"); onClose(); } },
    ];

    if (isSuperAdmin) {
      pages.push({
        id: "p-admin",
        group: "Pages",
        title: "Super Admin Command Center",
        subtitle: "Platform telemetry, fleet & moderation",
        icon: <FaCrown className="text-amber-400" />,
        action: () => { navigate("/superadmin"); onClose(); },
      });
    }

    const matchedPages = q
      ? pages.filter((p) => `${p.title} ${p.subtitle}`.toLowerCase().includes(q))
      : pages;

    const matchedPantry: CommandItem[] = q
      ? pantrySource
          .filter((item) =>
            `${item.productName} ${item.category || ""} ${item.storageLocation || ""}`
              .toLowerCase()
              .includes(q)
          )
          .slice(0, 6)
          .map((item) => ({
            id: `item-${item._id}`,
            group: "Pantry Items",
            title: item.productName,
            subtitle: `${item.quantity} ${item.unit} • ${item.storageLocation || "Pantry"}${item.expiryDate ? ` • Exp ${item.expiryDate}` : ""}`,
            icon: <FiCodesandbox className="text-amber-500" />,
            action: () => {
              navigate(`/kitchenitems?search=${encodeURIComponent(item.productName)}`);
              onClose();
            },
          }))
      : [];

    const matchedMarket: CommandItem[] = q
      ? (shoppingItems || [])
          .filter((item) => item.name.toLowerCase().includes(q))
          .slice(0, 4)
          .map((item) => ({
            id: `shop-${item._id}`,
            group: "Market List",
            title: item.name,
            subtitle: `${item.neededQuantity} ${item.unit} • ${item.isBought ? "Purchased" : "To Buy"}`,
            icon: <FiShoppingBag className="text-blue-500" />,
            action: () => {
              navigate("/additemstoshoppingcart");
              onClose();
            },
          }))
      : [];

    const quickAdd: CommandItem[] =
      query.trim().length >= 2
        ? [
            {
              id: "quick-add-market",
              group: "Quick Action",
              title: `Add "${query.trim()}" to Market List`,
              subtitle: "Instantly add 1 unit to your shared grocery list",
              icon: <FiPlus className="text-emerald-500" />,
              action: async () => {
                try {
                  await dispatch(
                    addItemsToShoppingCart({
                      name: query.trim(),
                      neededQuantity: 1,
                      unit: "Pieces",
                      notes: "Quick-added via Command Search",
                    })
                  ).unwrap();
                  setQuickStatus(`Added "${query.trim()}" to Market List!`);
                  setQuery("");
                  setTimeout(() => onClose(), 800);
                } catch {
                  setQuickStatus("Could not add to Market List. Please try again.");
                }
              },
            },
          ]
        : [];

    return [...quickAdd, ...matchedPantry, ...matchedMarket, ...matchedPages];
  }, [query, pantrySource, shoppingItems, isSuperAdmin, navigate, onClose, dispatch]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === "Enter" && results[activeIndex]) {
        e.preventDefault();
        results[activeIndex].action();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 backdrop-blur-xs pt-14 sm:pt-24 px-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick search and navigation"
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-800 overflow-hidden animate-modalPop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 dark:border-slate-800">
          <FiSearch className="text-lg text-emerald-600 dark:text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, search pantry items, or quick-add to Market List..."
            className="flex-1 bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono font-bold text-gray-400 dark:text-slate-500 bg-gray-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-gray-200 dark:border-slate-700">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command search"
            className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <FiX />
          </button>
        </div>

        {quickStatus && (
          <div className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-xs font-semibold px-4 py-2 border-b border-emerald-100 dark:border-emerald-900">
            {quickStatus}
          </div>
        )}

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400 dark:text-slate-500">
              No matching pages or items found.
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-white ring-1 ring-emerald-200 dark:ring-emerald-800"
                      : "text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 flex items-center justify-center text-base shrink-0 shadow-2xs">
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold truncate">{item.title}</p>
                      <p className="text-[11px] text-gray-400 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500 hidden sm:inline">
                      {item.group}
                    </span>
                    <FiArrowRight className={`text-xs transition-transform ${isSelected ? "translate-x-0.5 text-emerald-600 dark:text-emerald-400" : "text-gray-300 dark:text-slate-600"}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 bg-gray-50 dark:bg-slate-950/70 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-gray-400 dark:text-slate-500">
          <span className="flex items-center gap-1.5">
            <FiCommand className="text-emerald-600 dark:text-emerald-400" />
            <span>Type to search or quick-add to Market List</span>
          </span>
          <span className="hidden sm:inline font-mono">↑↓ Navigate • ↵ Select</span>
        </div>
      </div>
    </div>
  );
}
