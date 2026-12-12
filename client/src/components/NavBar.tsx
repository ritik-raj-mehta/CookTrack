import React, { useEffect, useState } from "react";
import { MenuFoldOutlined, MenuUnfoldOutlined } from "@ant-design/icons";
import { Button, Layout, Menu, theme } from "antd";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { FaCartPlus, FaHome } from "react-icons/fa";
import { FiCalendar, FiActivity, FiCodesandbox, FiCopy, FiCheck, FiLogOut, FiMenu, FiSearch, FiX } from "react-icons/fi";
import { IoMdAdd } from "react-icons/io";
import { FaPeopleGroup, FaCrown } from "react-icons/fa6";
import { LuChefHat } from "react-icons/lu";
import { useDispatch, useSelector } from "react-redux";
import { type AppDispatch, type RootState, persistor } from "../stores/store";
import { logout } from "../stores/slices/AuthSlice";
import { resetKitchenState } from "../stores/slices/KitchenSlice";
import { useTheme } from "../contexts/ThemeContext";
import ThemeToggle from "./ThemeToggle";
import { getThreshold } from "../utils/inventory";

const { Sider } = Layout;

const NavBar: React.FC<{ onOpenCommand?: () => void }> = ({ onOpenCommand }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const { isDark } = useTheme();
  const {
    token: { colorBgContainer },
  } = theme.useToken();

  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { kitchenId, role, user } = useSelector((state: RootState) => state.auth);
  const { kitchenData, kitchenItems, shoppingItems } = useSelector((state: RootState) => state.kitchen);

  const isSuperAdmin =
    role === "SuperAdmin" ||
    (user?.email && user.email.toLowerCase() === "ritikmehta9835@gmail.com");

  const pendingMarketCount = (shoppingItems || []).filter((item) => !item.isBought).length;
  const activePantrySource =
    kitchenItems && kitchenItems.length > 0
      ? kitchenItems
      : kitchenData?.kitchenItemIds || [];
  const lowStockAlertCount = activePantrySource.filter(
    (item) => Number(item.quantity) <= getThreshold(item)
  ).length;

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileDrawerOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileDrawerOpen]);

  const pathToKey: Record<string, string> = {
    "/dashboard": "1",
    "/kitchenitems": "2",
    "/additemstokitchen": "3",
    "/additemstoshoppingcart": "4",
    "/recipes": "7",
    "/meal-planner": "8",
    "/insights": "6",
    "/kitchenmembers": "5",
  };

  const selectedKey = pathToKey[location.pathname] || "1";

  const handleCopyInvite = () => {
    if (kitchenId) {
      navigator.clipboard.writeText(kitchenId);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleSignOut = async () => {
    try {
      await dispatch(logout()).unwrap();
    } catch {
      // Proceed to clear client state even if session already expired
    } finally {
      dispatch(resetKitchenState());
      await persistor.purge();
      setMobileDrawerOpen(false);
      navigate("/");
    }
  };

  const mobileBottomNav = [
    { to: "/dashboard", icon: <FaHome className="text-xl" />, label: "Hub" },
    { to: "/kitchenitems", icon: <FiCodesandbox className="text-xl" />, label: "Pantry", badge: lowStockAlertCount },
    { to: "/meal-planner", icon: <FiCalendar className="text-2xl" />, label: "Plan", isAction: true },
    { to: "/additemstoshoppingcart", icon: <FaCartPlus className="text-xl" />, label: "Market", badge: pendingMarketCount },
    { to: "/recipes", icon: <LuChefHat className="text-xl" />, label: "Cook" },
  ];

  const fullNavItems = [
    { to: "/dashboard", icon: <FaHome className="text-lg text-emerald-500" />, label: "Kitchen Hub" },
    { to: "/kitchenitems", icon: <FiCodesandbox className="text-lg text-amber-500" />, label: "Pantry", badge: lowStockAlertCount },
    { to: "/additemstokitchen", icon: <IoMdAdd className="text-lg text-green-500" />, label: "Restock" },
    { to: "/additemstoshoppingcart", icon: <FaCartPlus className="text-lg text-blue-500" />, label: "Market List", badge: pendingMarketCount },
    { to: "/recipes", icon: <LuChefHat className="text-lg text-emerald-500" />, label: "What Can I Cook?" },
    { to: "/meal-planner", icon: <FiCalendar className="text-lg text-teal-500" />, label: "Weekly Planner" },
    { to: "/insights", icon: <FiActivity className="text-lg text-cyan-500" />, label: "Insights" },
    { to: "/kitchenmembers", icon: <FaPeopleGroup className="text-lg text-indigo-500" />, label: "Kitchen Crew" },
  ];

  const renderBadge = (count?: number, tone: "amber" | "blue" = "amber") => {
    if (!count || count <= 0) return null;
    const style =
      tone === "blue"
        ? "bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300"
        : "bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300";
    return (
      <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full ${style}`}>
        {count > 99 ? "99+" : count}
      </span>
    );
  };

  return (
    <>
      {/* ==================================================================== */}
      {/* 1. DESKTOP & TABLET STICKY SIDEBAR (VISIBLE ON md: AND ABOVE)        */}
      {/* ==================================================================== */}
      <div className="hidden md:block shrink-0">
        <Sider
          style={{
            background: colorBgContainer,
            height: "100vh",
            position: "sticky",
            top: 0,
            boxShadow: isDark
              ? "1px 0 12px 0 rgba(0, 0, 0, 0.4)"
              : "1px 0 12px 0 rgba(0, 0, 0, 0.04)",
            zIndex: 20,
            borderRight: isDark ? "1px solid #1e293b" : "1px solid #f1f5f9",
            transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
          trigger={null}
          collapsible
          collapsed={collapsed}
          width={240}
          collapsedWidth={80}
        >
          <div className="flex flex-col h-full justify-between overflow-y-auto no-scrollbar">
            <div>
              {/* Top Header Row with Logo & Collapse Button */}
              <div
                className={`flex items-center ${
                  collapsed ? "justify-center flex-col gap-2 py-3" : "justify-between px-4 py-4"
                } border-b border-gray-100 dark:border-slate-800/80 min-h-[68px] transition-all`}
              >
                {!collapsed ? (
                  <NavLink to="/" className="flex items-center space-x-2.5 truncate group">
                    <div className="bg-gradient-to-tr from-green-600 to-emerald-400 text-white p-2 rounded-xl text-xl shadow-xs group-hover:scale-105 transition-transform">
                      <LuChefHat />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-lg font-bold font-serif text-gray-900 dark:text-white tracking-tight truncate flex items-center">
                        CookTrack
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ml-1"></span>
                      </span>
                      <span className="text-[10px] text-gray-400 dark:text-gray-400 font-semibold uppercase tracking-wider truncate max-w-[120px]">
                        {kitchenData?.kitchenName || "Kitchen System"}
                      </span>
                    </div>
                  </NavLink>
                ) : (
                  <NavLink
                    to="/dashboard"
                    title="Kitchen Hub"
                    className="bg-gradient-to-tr from-green-600 to-emerald-400 text-white p-2 rounded-xl text-xl shadow-xs hover:scale-105 transition-transform"
                  >
                    <LuChefHat />
                  </NavLink>
                )}

                <Button
                  type="text"
                  icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                  onClick={() => setCollapsed(!collapsed)}
                  className="text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition"
                  style={{ fontSize: "16px" }}
                  title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                />
              </div>

              {/* Quick Search Trigger */}
              {onOpenCommand && (
                <div className="px-3 pt-3">
                  <button
                    type="button"
                    onClick={onOpenCommand}
                    title="Quick Search & Jump (Ctrl+K)"
                    className={`w-full flex items-center ${collapsed ? "justify-center px-2" : "justify-between px-3"} py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition cursor-pointer`}
                  >
                    <span className="flex items-center gap-2">
                      <FiSearch className="text-sm shrink-0" />
                      {!collapsed && <span className="font-medium">Quick Search...</span>}
                    </span>
                    {!collapsed && (
                      <kbd className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        ⌘K
                      </kbd>
                    )}
                  </button>
                </div>
              )}

              {/* Navigation Menu */}
              <div className="py-3">
                <Menu
                  style={{
                    fontSize: "14px",
                    fontWeight: 500,
                    borderRight: 0,
                    background: "transparent",
                  }}
                  theme={isDark ? "dark" : "light"}
                  mode="inline"
                  selectedKeys={[selectedKey]}
                  items={[
                    {
                      key: "1",
                      icon: <FaHome className="text-lg text-emerald-500" />,
                      label: <NavLink to="/dashboard">Kitchen Hub</NavLink>,
                    },
                    {
                      key: "2",
                      icon: <FiCodesandbox className="text-lg text-amber-500" />,
                      label: (
                        <NavLink to="/kitchenitems" className="flex items-center justify-between w-full">
                          <span>Pantry</span>
                          {!collapsed && renderBadge(lowStockAlertCount, "amber")}
                        </NavLink>
                      ),
                    },
                    {
                      key: "3",
                      icon: <IoMdAdd className="text-lg text-green-500" />,
                      label: <NavLink to="/additemstokitchen">Restock</NavLink>,
                    },
                    {
                      key: "4",
                      icon: <FaCartPlus className="text-lg text-blue-500" />,
                      label: (
                        <NavLink to="/additemstoshoppingcart" className="flex items-center justify-between w-full">
                          <span>Market List</span>
                          {!collapsed && renderBadge(pendingMarketCount, "blue")}
                        </NavLink>
                      ),
                    },
                    {
                      key: "7",
                      icon: <LuChefHat className="text-lg text-emerald-500" />,
                      label: <NavLink to="/recipes">What Can I Cook?</NavLink>,
                    },
                    {
                      key: "8",
                      icon: <FiCalendar className="text-lg text-teal-500" />,
                      label: <NavLink to="/meal-planner">Weekly Planner</NavLink>,
                    },
                    {
                      key: "6",
                      icon: <FiActivity className="text-lg text-cyan-500" />,
                      label: <NavLink to="/insights">Insights</NavLink>,
                    },
                    {
                      key: "5",
                      icon: <FaPeopleGroup className="text-lg text-indigo-500" />,
                      label: <NavLink to="/kitchenmembers">Kitchen Crew</NavLink>,
                    },
                  ]}
                />
              </div>
            </div>

            <div className="mt-auto">
              {/* Super Admin Controls */}
              {isSuperAdmin && (
                <div className="p-3 border-t border-gray-100 dark:border-slate-800/80">
                  <NavLink
                    to="/superadmin"
                    title="Super Admin Command Center"
                    className={`flex items-center ${collapsed ? "justify-center" : "gap-2.5"} px-3 py-2.5 rounded-xl bg-amber-400 text-slate-950 hover:bg-amber-300 font-bold text-xs transition shadow-xs`}
                  >
                    <FaCrown className="text-sm shrink-0" />
                    {!collapsed && <span className="truncate">Super Admin</span>}
                  </NavLink>
                </div>
              )}

              {/* Bottom User + Status + Sign Out */}
              <div className="p-3 border-t border-gray-100 dark:border-slate-800/80 space-y-2.5">
                {!collapsed && (
                  <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 rounded-xl p-2.5 flex items-center gap-2.5">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <div className="text-xs min-w-0 flex-1">
                      <p className="font-semibold text-emerald-900 dark:text-emerald-300 truncate">
                        {user?.username || "Kitchen Member"}
                      </p>
                      <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400/70 truncate">
                        {role === "KitchenAdmin" ? "Kitchen Admin" : role || "Member"} • Synced
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign Out"
                  className={`w-full flex items-center ${collapsed ? "justify-center px-2" : "justify-center gap-2 px-3"} py-2 rounded-xl bg-red-50/80 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 font-bold text-xs transition active:scale-95 cursor-pointer border border-red-200/60 dark:border-red-900/50`}
                >
                  <FiLogOut className="text-sm shrink-0" />
                  {!collapsed && <span>Sign Out</span>}
                </button>
              </div>
            </div>
          </div>
        </Sider>
      </div>

      {/* ==================================================================== */}
      {/* 2. MOBILE TOP APP BAR (ONLY ON md:hidden)                            */}
      {/* ==================================================================== */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-gray-100 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between shadow-2xs transition-colors">
        <NavLink to="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="bg-gradient-to-tr from-green-600 to-emerald-400 text-white p-1.5 rounded-xl text-lg shadow-xs shrink-0">
            <LuChefHat />
          </div>
          <div className="min-w-0">
            <span className="text-base font-bold font-serif text-gray-900 dark:text-white tracking-tight flex items-center">
              CookTrack
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ml-1"></span>
            </span>
            <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium truncate max-w-[140px]">
              {kitchenData?.kitchenName || "Kitchen"}
            </p>
          </div>
        </NavLink>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenCommand && (
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Quick search"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 transition active:scale-95 cursor-pointer"
              title="Quick Search"
            >
              <FiSearch className="text-base" />
            </button>
          )}
          <ThemeToggle />

          {kitchenId && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-200/90 dark:border-amber-800 text-amber-900 dark:text-amber-300 px-2 py-1 rounded-lg text-xs font-mono font-bold active:scale-95 transition cursor-pointer"
              title="Copy Invite Code"
            >
              {copiedCode ? <FiCheck className="text-emerald-600 dark:text-emerald-400" /> : <FiCopy className="text-xs" />}
              <span>{copiedCode ? "Copied" : kitchenId}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="p-2 rounded-xl text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 transition active:scale-95 cursor-pointer"
            aria-label="Open mobile menu"
          >
            <FiMenu className="text-xl" />
          </button>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* 3. MOBILE SLIDE-OUT DRAWER MENU                                      */}
      {/* ==================================================================== */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-fadeIn"
            onClick={() => setMobileDrawerOpen(false)}
          ></div>

          {/* Drawer Panel */}
          <div className="relative w-4/5 max-w-xs bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col justify-between z-10 animate-slideIn border-r border-gray-100 dark:border-slate-800 transition-colors">
            <div className="flex-1 overflow-y-auto">
              {/* Drawer Header */}
              <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
                <div className="flex items-center gap-2.5">
                  <div className="bg-gradient-to-tr from-green-600 to-emerald-400 text-white p-2 rounded-xl text-xl shadow-xs">
                    <LuChefHat />
                  </div>
                  <div>
                    <h3 className="text-base font-bold font-serif text-gray-900 dark:text-white">CookTrack</h3>
                    <p className="text-[10px] text-gray-400 dark:text-gray-400 uppercase tracking-wider font-semibold">
                      {user?.username || "Menu"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close mobile menu"
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <FiX className="text-xl" />
                </button>
              </div>

              {/* Kitchen Badge Card */}
              {kitchenData && (
                <div className="p-4 pb-2">
                  <div className="bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 rounded-xl p-3">
                    <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide">
                      Active Kitchen
                    </p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate mt-0.5">
                      {kitchenData.kitchenName}
                    </p>
                    {kitchenId && (
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-emerald-100/80 dark:border-emerald-900/60 text-xs">
                        <span className="text-gray-500 dark:text-slate-400 font-mono text-[11px]">Code: {kitchenId}</span>
                        <button
                          type="button"
                          onClick={handleCopyInvite}
                          className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {copiedCode ? "Copied!" : "Copy Code"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Nav Links */}
              <nav className="p-3 space-y-1">
                {fullNavItems.map((item, idx) => {
                  const isActive = location.pathname === item.to;
                  return (
                    <NavLink
                      key={idx}
                      to={item.to}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition ${
                        isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 shadow-2xs"
                          : "text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 active:bg-gray-100 dark:active:bg-slate-700"
                      }`}
                    >
                      <span className="text-lg shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                      {renderBadge(item.badge, item.to === "/additemstoshoppingcart" ? "blue" : "amber")}
                    </NavLink>
                  );
                })}
              </nav>

              {/* Super Admin Drawer Link */}
              {isSuperAdmin && (
                <div className="px-4 py-2">
                  <NavLink
                    to="/superadmin"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-amber-400 text-slate-950 font-black text-xs hover:bg-amber-300 transition shadow-xs"
                  >
                    <FaCrown className="text-base" />
                    <span>Super Admin Command Center</span>
                  </NavLink>
                </div>
              )}
            </div>

            {/* Bottom Actions: Sign-out */}
            <div className="p-4 border-t border-gray-100 dark:border-slate-800 shrink-0">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 font-bold text-xs transition active:scale-95 cursor-pointer border border-red-200/60 dark:border-red-900/60"
              >
                <FiLogOut className="text-sm" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 4. MOBILE BOTTOM APP BAR (THUMB-FRIENDLY QUICK NAVIGATION)           */}
      {/* ==================================================================== */}
      <nav
        aria-label="Quick navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-gray-200/90 dark:border-slate-800 shadow-lg px-2 py-1.5 flex items-center justify-around transition-colors"
      >
        {mobileBottomNav.map((tab, idx) => {
          const isActive = location.pathname === tab.to;
          if (tab.isAction) {
            return (
              <NavLink
                key={idx}
                to={tab.to}
                className="flex flex-col items-center justify-center -mt-5 group"
              >
                <div className={`w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-green-500 text-white flex items-center justify-center shadow-md shadow-emerald-600/30 active:scale-90 transition transform ${isActive ? "ring-4 ring-emerald-200 dark:ring-emerald-900" : ""}`}>
                  {tab.icon}
                </div>
                <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 mt-0.5">
                  {tab.label}
                </span>
              </NavLink>
            );
          }

          return (
            <NavLink
              key={idx}
              to={tab.to}
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition min-w-[54px] ${
                isActive
                  ? "text-emerald-600 dark:text-emerald-400 font-bold"
                  : "text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 active:scale-95"
              }`}
            >
              <div className="relative">
                {tab.icon}
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {tab.badge > 9 ? "9+" : tab.badge}
                  </span>
                )}
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
                )}
              </div>
              <span className="text-[10px] mt-0.5 font-medium tracking-tight">
                {tab.label}
              </span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
};

export default NavBar;
