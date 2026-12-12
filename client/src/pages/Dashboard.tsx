import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AiOutlineRise } from "react-icons/ai";
import { FaCartPlus, FaStore } from "react-icons/fa";
import { FiAlertTriangle, FiCalendar, FiCheck, FiCodesandbox, FiCopy, FiPlus, FiTrendingUp, FiZap } from "react-icons/fi";
import { LuChefHat } from "react-icons/lu";
import { SlCalender } from "react-icons/sl";
import EatFirst from "../components/EatFirst";
import { expiryDays, getThreshold } from "../utils/inventory";
import ThemeToggle from "../components/ThemeToggle";
import type { AppDispatch, RootState } from "../stores/store";
import { addKitchenItems, fetchKitchenData } from "../stores/slices/KitchenSlice";
import { QUICK_PANTRY_STAPLES, getFutureDateString } from "../constants/kitchenOptions";
import type { KitchenItem } from "../types/KitchenTypes";

const Dashboard = () => {
  const { kitchenData, loading } = useSelector((state: RootState) => state.kitchen);
  const { kitchenId, userId, isAuthenticated } = useSelector(
    (state: RootState) => state.auth
  );
  const dispatch = useDispatch<AppDispatch>();
  const [copied, setCopied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [seedingStarter, setSeedingStarter] = useState(false);
  const [starterNotice, setStarterNotice] = useState<string | null>(null);

  const handleLoadStarterPack = async () => {
    if (seedingStarter) return;
    setSeedingStarter(true);
    setStarterNotice(null);
    try {
      for (const staple of QUICK_PANTRY_STAPLES.slice(0, 5)) {
        await dispatch(
          addKitchenItems({
            productName: staple.productName,
            category: staple.category,
            quantity: staple.quantity,
            unit: staple.unit,
            storageLocation: staple.storageLocation,
            expiryDate: getFutureDateString(staple.days),
            lowStockThreshold: Math.max(0.5, Number((staple.quantity * 0.4).toFixed(2))),
            refillTarget: Math.max(staple.quantity, 2),
            notes: "Starter pantry item",
          })
        ).unwrap();
      }
      await dispatch(fetchKitchenData()).unwrap();
      setStarterNotice("Added 5 starter staples to your pantry!");
    } catch {
      setLoadError("Could not load starter items right now. Try adding an item manually.");
    } finally {
      setSeedingStarter(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (kitchenId && userId) {
      setLoadError(null);
      dispatch(fetchKitchenData()).unwrap().catch(failure => {
        if (active) setLoadError(typeof failure === 'string' ? failure : 'Unable to load your pantry.');
      });
    }
    return () => { active = false; };
  }, [dispatch, kitchenId, userId, isAuthenticated]);

  const handleCopyCode = () => {
    if (kitchenId) {
      navigator.clipboard.writeText(kitchenId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatAddedDate = (dateStr?: string) => {
    if (!dateStr) return "Recently added";
    const date = new Date(dateStr);
    const diffMs = Date.now() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 3600 * 24));
    if (diffDays <= 0) return "Added today";
    if (diffDays === 1) return "Added yesterday";
    return `Added ${diffDays} days ago`;
  };

  // Kitchen items calculations
  const items: KitchenItem[] = (kitchenData?.kitchenItemIds as KitchenItem[]) || [];
  const totalItems = items.length;

  // Low stock
  const lowStockCount = items.filter((item: KitchenItem) => item.quantity <= getThreshold(item)).length;

  const now = new Date();
  const expiringSoonCount = items.filter(item => { const days = expiryDays(item.expiryDate); return item.quantity > 0 && days !== null && days >= 0 && days <= 7; }).length;

  // Added this week
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);

  const addedThisWeekCount = items.filter((item) => {
    if (!item.createdAt) return false;
    const created = new Date(item.createdAt);
    return created >= sevenDaysAgo && created <= now;
  }).length;

  // Last 10 items added
  const recentItems: KitchenItem[] = [...items]
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    )
    .slice(0, 10);

  return (
    <div className="w-full max-w-full bg-slate-50 dark:bg-slate-950 min-h-screen overflow-x-hidden text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Top Header Bar */}
      <div className="bg-white dark:bg-slate-900 py-4 border-b border-gray-100 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-colors">
        <div>
          <h1 className="text-xl sm:text-3xl font-serif font-bold text-gray-900 dark:text-white tracking-tight">
            {kitchenData?.kitchenName ? `${kitchenData.kitchenName} Hub` : "Kitchen Hub"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 font-medium mt-0.5">
            Welcome back! Here's a live overview of your kitchen inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 w-full sm:w-auto">
          <div className="hidden md:flex items-center shrink-0">
            <ThemeToggle />
          </div>
          {kitchenId && (
            <div className="flex items-center gap-1.5 sm:gap-2 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800 px-2.5 sm:px-3 py-1.5 rounded-xl shadow-2xs max-w-full">
              <span className="text-[11px] sm:text-xs font-semibold text-amber-900 dark:text-amber-300 shrink-0">Code:</span>
              <span className="font-mono font-bold text-amber-800 dark:text-amber-400 text-xs sm:text-sm tracking-wider truncate max-w-[110px] xs:max-w-[150px] sm:max-w-none">
                {kitchenId}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="text-[11px] sm:text-xs flex items-center gap-1 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white px-2 sm:px-2.5 py-1 rounded-lg transition font-medium cursor-pointer shadow-xs shrink-0"
                title="Copy kitchen invite code"
              >
                {copied ? <FiCheck className="text-xs sm:text-sm" /> : <FiCopy className="text-xs sm:text-sm" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          )}
          <Link
            to="/"
            className="bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 active:scale-95 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 px-3 sm:px-3.5 py-1.5 rounded-xl font-semibold text-xs sm:text-sm transition shadow-2xs cursor-pointer hover-lift shrink-0"
          >
            Home
          </Link>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5 sm:space-y-8 animate-fadeIn">
        {/* Metric Cards Grid */}
        <div className="stagger-grid grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {/* Total Products */}
          <Link
            to="/kitchenitems"
            className="bg-white dark:bg-slate-900 p-3.5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all duration-200 hover-lift active:scale-[0.98] block"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start gap-2 sm:gap-0">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider truncate">
                  Total Products
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-0.5 sm:mt-1">
                  {loading && !kitchenData ? "—" : totalItems}
                </h3>
                <p className="text-[10px] sm:text-xs text-gray-400 dark:text-slate-500 mt-0.5 truncate">in pantry stock →</p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-xl sm:text-2xl p-2 sm:p-3 rounded-xl sm:rounded-2xl shrink-0 self-end sm:self-start">
                <FiCodesandbox />
              </div>
            </div>
          </Link>

          {/* Low Stock */}
          <Link
            to="/kitchenitems?filter=low"
            className="bg-white dark:bg-slate-900 p-3.5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-slate-800 hover:border-red-300 dark:hover:border-red-700 transition-all duration-200 hover-lift active:scale-[0.98] block"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start gap-2 sm:gap-0">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider truncate">
                  Low Stock
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-red-600 dark:text-red-400 mt-0.5 sm:mt-1">
                  {loading && !kitchenData ? "—" : lowStockCount}
                </h3>
                <p className="text-[10px] sm:text-xs text-gray-400 dark:text-slate-500 mt-0.5 truncate">need refill →</p>
              </div>
              <div className="bg-red-50 dark:bg-red-950/60 text-red-500 dark:text-red-400 text-xl sm:text-2xl p-2 sm:p-3 rounded-xl sm:rounded-2xl shrink-0 self-end sm:self-start">
                <FiAlertTriangle />
              </div>
            </div>
          </Link>

          {/* Added This Week */}
          <Link
            to="/kitchenitems"
            className="bg-white dark:bg-slate-900 p-3.5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 transition-all duration-200 hover-lift active:scale-[0.98] block"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start gap-2 sm:gap-0">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider truncate">
                  Added Week
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-amber-800 dark:text-amber-300 mt-0.5 sm:mt-1">
                  {loading && !kitchenData ? "—" : addedThisWeekCount}
                </h3>
                <p className="text-[10px] sm:text-xs text-gray-400 dark:text-slate-500 mt-0.5 truncate">recent additions →</p>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 text-xl sm:text-2xl p-2 sm:p-3 rounded-xl sm:rounded-2xl shrink-0 self-end sm:self-start">
                <AiOutlineRise />
              </div>
            </div>
          </Link>

          {/* Expiring Soon */}
          <Link
            to="/kitchenitems?filter=expiring"
            className="bg-white dark:bg-slate-900 p-3.5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700 transition-all duration-200 hover-lift active:scale-[0.98] block"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start gap-2 sm:gap-0">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-wider truncate">
                  Expiring Soon
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-orange-600 dark:text-orange-400 mt-0.5 sm:mt-1">
                  {loading && !kitchenData ? "—" : expiringSoonCount}
                </h3>
                <p className="text-[10px] sm:text-xs text-gray-400 dark:text-slate-500 mt-0.5 truncate">next 7 days →</p>
              </div>
              <div className="bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400 text-xl sm:text-2xl p-2 sm:p-3 rounded-xl sm:rounded-2xl shrink-0 self-end sm:self-start">
                <SlCalender />
              </div>
            </div>
          </Link>
        </div>

        {/* 1-Click Starter Pantry & Guided Setup (only shown on empty pantry) */}
        {!loading && kitchenData && items.length === 0 && (
          <div className="bg-gradient-to-br from-emerald-50 via-white to-amber-50/60 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 rounded-3xl p-5 sm:p-7 shadow-xs space-y-5 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 rounded-full">
                  <FiZap className="text-amber-500" /> Quick Start Checklist
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                  Welcome to {kitchenData.kitchenName}! Let's set up your kitchen
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-400">
                  Load 5 everyday starter staples in one click to immediately test expiry alerts, recipe matching, and insights.
                </p>
              </div>
              <button
                type="button"
                disabled={seedingStarter}
                onClick={handleLoadStarterPack}
                className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md transition hover-lift active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <FiZap />
                <span>{seedingStarter ? "Loading Starter Items..." : "Load 5 Starter Pantry Items"}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <Link to="/additemstokitchen" className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-800/70 border border-gray-100 dark:border-slate-700 hover:border-emerald-300 transition flex items-center gap-3">
                <span className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center shrink-0">1</span>
                <div><p className="font-bold text-gray-900 dark:text-white">Stock your pantry</p><p className="text-gray-500 dark:text-slate-400">Add items or load starters</p></div>
              </Link>
              <Link to="/recipes" className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-800/70 border border-gray-100 dark:border-slate-700 hover:border-emerald-300 transition flex items-center gap-3">
                <span className="w-7 h-7 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 font-bold flex items-center justify-center shrink-0">2</span>
                <div><p className="font-bold text-gray-900 dark:text-white">Explore recipes</p><p className="text-gray-500 dark:text-slate-400">See what you can cook</p></div>
              </Link>
              <Link to="/kitchenmembers" className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-800/70 border border-gray-100 dark:border-slate-700 hover:border-emerald-300 transition flex items-center gap-3">
                <span className="w-7 h-7 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-bold flex items-center justify-center shrink-0">3</span>
                <div><p className="font-bold text-gray-900 dark:text-white">Invite your crew</p><p className="text-gray-500 dark:text-slate-400">Share code {kitchenId}</p></div>
              </Link>
            </div>
          </div>
        )}

        {starterNotice && (
          <div role="status" className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold animate-fadeIn">
            {starterNotice}
          </div>
        )}

        <EatFirst key={userId} items={items} loading={loading && !kitchenData} error={loadError} onRetry={() => {
          setLoadError(null);
          dispatch(fetchKitchenData()).unwrap().catch(failure => setLoadError(typeof failure === 'string' ? failure : 'Unable to load your pantry.'));
        }} />

        {/* Quick Actions Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-xs border border-gray-100 dark:border-slate-800 transition-colors">
          <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Quick Actions</h2>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5 mb-4 sm:mb-5">
            Common actions to organize and track your kitchen inventory.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            <Link
              to="/additemstokitchen"
              className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 py-3 sm:py-2.5 px-3 rounded-xl text-white font-semibold text-xs sm:text-sm shadow-sm transition hover-lift active:scale-95 text-center"
            >
              <FiPlus className="text-base shrink-0" />
              <span className="truncate">Restock Pantry</span>
            </Link>

            <Link
              to="/kitchenitems"
              className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-amber-50/70 dark:hover:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-300 font-semibold py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm transition shadow-2xs hover-lift active:scale-95 text-center"
            >
              <FaStore className="text-base text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">View Pantry</span>
            </Link>

            <Link
              to="/additemstoshoppingcart"
              className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 border border-blue-200 dark:border-blue-700 text-blue-800 dark:text-blue-300 font-semibold py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm transition shadow-2xs hover-lift active:scale-95 text-center"
            >
              <FaCartPlus className="text-base text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="truncate">Market List</span>
            </Link>

            <Link
              to="/recipes"
              className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 font-semibold py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm transition shadow-2xs hover-lift active:scale-95 text-center"
            >
              <LuChefHat className="text-base text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Cook Recipes</span>
            </Link>

            <Link
              to="/meal-planner"
              className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-300 font-semibold py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm transition shadow-2xs hover-lift active:scale-95 text-center"
            >
              <FiCalendar className="text-base text-teal-600 dark:text-teal-400 shrink-0" />
              <span className="truncate">Meal Planner</span>
            </Link>

            <Link
              to="/insights"
              className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 hover:bg-cyan-50/70 dark:hover:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-700 text-cyan-800 dark:text-cyan-300 font-semibold py-3 sm:py-2.5 px-3 rounded-xl text-xs sm:text-sm transition shadow-2xs hover-lift active:scale-95 text-center"
            >
              <FiTrendingUp className="text-base text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="truncate">Insights</span>
            </Link>
          </div>
        </div>

        {/* Recent Products Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-xs border border-gray-100 dark:border-slate-800 transition-colors">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">Recent Products</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                Your latest inventory entries and stock levels.
              </p>
            </div>
            {recentItems.length > 0 && (
              <Link
                to="/kitchenitems"
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 active:underline shrink-0 ml-2"
              >
                View all ({totalItems}) →
              </Link>
            )}
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            {recentItems.length === 0 ? (
              <div className="text-center py-12 px-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-gray-200 dark:border-slate-700">
                <FiCodesandbox className="text-3xl text-gray-400 dark:text-slate-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-700 dark:text-slate-300">No products added yet</p>
                <p className="text-xs text-gray-400 dark:text-slate-500 mt-0.5">
                  Start stocking your kitchen by adding items to your inventory.
                </p>
                <Link
                  to="/additemstokitchen"
                  className="inline-flex items-center gap-1.5 mt-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2 rounded-lg transition active:scale-95"
                >
                  <FiPlus /> Add First Item
                </Link>
              </div>
            ) : (
              recentItems.map((k, idx) => (
                <div
                  key={k._id || `${k.productName}-${idx}`}
                  className="flex items-center justify-between p-3 sm:p-4 bg-gray-50/70 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 border border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700 rounded-xl transition duration-150 hover-lift gap-2.5 sm:gap-3"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                    <div className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-base sm:text-lg rounded-xl p-2 sm:p-2.5 shrink-0">
                      <FiCodesandbox />
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">{k.productName}</h3>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-gray-500 dark:text-slate-400 font-medium mt-0.5">
                        <span className="text-gray-700 dark:text-slate-300 font-semibold shrink-0">
                          {k.quantity} {k.unit}
                        </span>
                        <span>•</span>
                        <span className="truncate">{formatAddedDate(k.createdAt)}</span>
                        {k.category && (
                          <>
                            <span className="hidden xs:inline">•</span>
                            <span className="hidden xs:inline text-gray-400 dark:text-slate-500 truncate max-w-[100px] sm:max-w-[120px]">{k.category}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {k.quantity === 0 ? (
                      <span className="bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-[10px] sm:text-xs font-bold px-2 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-2xs whitespace-nowrap">
                        Out of Stock
                      </span>
                    ) : k.quantity > getThreshold(k) ? (
                      <span className="bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] sm:text-xs font-bold px-2 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-2xs whitespace-nowrap">
                        In Stock
                      </span>
                    ) : (
                      <span className="bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] sm:text-xs font-bold px-2 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-2xs whitespace-nowrap">
                        Low Stock
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
