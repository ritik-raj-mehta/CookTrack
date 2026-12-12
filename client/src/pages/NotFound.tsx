import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { LuChefHat } from "react-icons/lu";
import { FiArrowLeft, FiHome } from "react-icons/fi";
import type { RootState } from "../stores/store";
import ThemeToggle from "../components/ThemeToggle";

const NotFound = () => {
  const { isAuthenticated, kitchenId } = useSelector((state: RootState) => state.auth);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-amber-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col items-center justify-center p-6 text-center relative transition-colors">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-3xl p-8 sm:p-10 shadow-xl space-y-6 animate-fadeIn">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-600 to-green-500 text-white flex items-center justify-center text-3xl shadow-md">
          <LuChefHat />
        </div>

        <div className="space-y-2">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-3 py-1 rounded-full">
            404 · Page Not Found
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-serif text-gray-900 dark:text-white">
            Nothing Cooking Here
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 leading-relaxed">
            The kitchen page you're looking for doesn't exist or may have been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            to={isAuthenticated && kitchenId ? "/dashboard" : "/"}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white font-bold text-xs sm:text-sm py-3 px-5 rounded-xl shadow-sm transition hover-lift"
          >
            <FiHome />
            <span>{isAuthenticated && kitchenId ? "Back to Kitchen Hub" : "Back to Home"}</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 font-semibold text-xs sm:text-sm py-3 px-5 rounded-xl transition"
          >
            <FiArrowLeft />
            <span>Landing Page</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
