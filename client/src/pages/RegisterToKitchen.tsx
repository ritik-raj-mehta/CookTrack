import { useEffect, useState } from "react";
import { LuChefHat } from "react-icons/lu";
import { FiArrowLeft, FiEye, FiEyeOff } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../stores/store";
import { registerToKitchen, clearError, clearMessage } from "../stores/slices/AuthSlice";
import { Link, Navigate, useNavigate } from "react-router-dom";
import OtpVerificationModal from "../components/OtpVerificationModal";
import ThemeToggle from "../components/ThemeToggle";

export type RegisterOtherUserType = {
  userName: string;
  userEmail: string;
  userPassword: string;
  kitchenName: string;
  kitchenId: string;
  phoneNumber: string;
};

const RegisterToKitchen = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { loading, error, message, isAuthenticated, kitchenId } = useSelector(
    (state: RootState) => state.auth
  );

  const [inputData, setInputData] = useState<RegisterOtherUserType>({
    userName: "",
    userEmail: "",
    userPassword: "",
    kitchenName: "",
    kitchenId: "",
    phoneNumber: "",
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    dispatch(clearError());
    dispatch(clearMessage());
  }, [dispatch]);

  if (isAuthenticated && kitchenId) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleInputData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setInputData((prev) => ({
      ...prev,
      [name]: name === "kitchenId" ? value.toUpperCase().replace(/\s+/g, "") : value,
    }));
    setLocalError(null);
    if (error) dispatch(clearError());
  };

  const handleForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalError(null);

    if (inputData.userPassword !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    if (inputData.userPassword.length < 8 || inputData.userPassword.length > 20) {
      setLocalError("Password must be between 8 and 20 characters.");
      return;
    }

    if (!inputData.phoneNumber.trim()) {
      setLocalError("Mobile number is required.");
      return;
    }

    try {
      const res = (await dispatch(registerToKitchen(inputData)).unwrap());
      if (res?.requiresOtp) {
        if (res.devOtp) setDevOtp(res.devOtp);
        if (res.warning) setWarning(res.warning);
        setShowOtpModal(true);
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      console.error("Joining kitchen failed:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-amber-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex justify-center items-center pt-16 pb-12 px-4 relative overflow-hidden transition-colors duration-250">
      {/* Soft ambient decorative background blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-300/20 dark:bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-300/15 dark:bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* Top Navigation */}
      <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between max-w-5xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-gray-200/80 dark:border-slate-800 px-3 py-2 rounded-xl shadow-2xs transition"
        >
          <FiArrowLeft />
          <span>Back to Home</span>
        </Link>
        <ThemeToggle />
      </div>

      {showOtpModal && (
        <OtpVerificationModal
          email={inputData.userEmail.trim()}
          devOtp={devOtp}
          warning={warning}
          onBack={() => setShowOtpModal(false)}
        />
      )}

      <div className="relative flex items-center flex-col bg-white dark:bg-slate-900 p-6 sm:p-10 w-full max-w-xl rounded-3xl shadow-xl border border-gray-100 dark:border-slate-800 animate-fadeIn transition-colors">
        <Link
          to="/"
          className="text-3xl bg-gradient-to-tr from-amber-500 to-orange-500 rounded-2xl text-white p-3 mb-4 shadow-md hover:scale-105 transition-transform duration-300"
        >
          <LuChefHat />
        </Link>

        <h2 className="text-2xl sm:text-3xl font-bold font-serif text-gray-900 dark:text-white pb-1 text-center">
          Join Existing Kitchen
        </h2>
        <p className="text-gray-500 dark:text-slate-400 text-xs sm:text-sm pb-6 text-center max-w-sm">
          Connect to a kitchen using the invite code provided by your household admin
        </p>

        {/* Feedback alerts */}
        {localError && (
          <div className="w-full text-red-600 dark:text-red-400 text-xs sm:text-sm bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 rounded-xl mb-4 text-center animate-fadeIn">
            {localError}
          </div>
        )}
        {error && (
          <div className="w-full text-red-600 dark:text-red-400 text-xs sm:text-sm bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 rounded-xl mb-4 text-center animate-fadeIn">
            {error}
          </div>
        )}
        {message && (
          <div className="w-full text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-3 rounded-xl mb-4 text-center animate-fadeIn">
            {message}
          </div>
        )}

        <div className="w-full">
          <form className="space-y-4" onSubmit={handleForm}>
            {/* Full Name & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col space-y-1.5">
                <label className="font-semibold text-xs uppercase tracking-wider text-gray-700 dark:text-slate-300" htmlFor="userName">
                  Full Name
                </label>
                <input
                  id="userName"
                  type="text"
                  required
                  className="bg-gray-50/80 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/10 transition"
                  placeholder="e.g. Jane Doe"
                  name="userName"
                  value={inputData.userName}
                  onChange={handleInputData}
                />
              </div>

              <div className="flex flex-col space-y-1.5">
                <label className="font-semibold text-xs uppercase tracking-wider text-gray-700 dark:text-slate-300" htmlFor="userEmail">
                  Email Address
                </label>
                <input
                  id="userEmail"
                  type="email"
                  required
                  className="bg-gray-50/80 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/10 transition"
                  placeholder="name@example.com"
                  name="userEmail"
                  value={inputData.userEmail}
                  onChange={handleInputData}
                />
              </div>
            </div>

            {/* Password & Confirm */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col space-y-1.5">
                <label className="font-semibold text-xs uppercase tracking-wider text-gray-700 dark:text-slate-300" htmlFor="userPassword">
                  Password (8-20 chars)
                </label>
                <div className="relative">
                  <input
                    id="userPassword"
                    type={showPassword ? "text" : "password"}
                    required
                    className="w-full bg-gray-50/80 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/10 transition"
                    placeholder="Create password"
                    name="userPassword"
                    value={inputData.userPassword}
                    onChange={handleInputData}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 cursor-pointer p-1"
                  >
                    {showPassword ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                  </button>
                </div>
                {inputData.userPassword.length > 0 && (
                  <span className={`text-[11px] font-medium ${inputData.userPassword.length >= 8 && inputData.userPassword.length <= 20 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                    {inputData.userPassword.length}/20 characters
                  </span>
                )}
              </div>

              <div className="flex flex-col space-y-1.5">
                <label className="font-semibold text-xs uppercase tracking-wider text-gray-700 dark:text-slate-300" htmlFor="confirmPassword">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    className="w-full bg-gray-50/80 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/10 transition"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setLocalError(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 cursor-pointer p-1"
                  >
                    {showConfirmPassword ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <span className={`text-[11px] font-medium ${confirmPassword === inputData.userPassword ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                    {confirmPassword === inputData.userPassword ? "Passwords match" : "Passwords do not match"}
                  </span>
                )}
              </div>
            </div>

            {/* Kitchen Invite Code & Kitchen Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col space-y-1.5">
                <label className="font-semibold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-300" htmlFor="kitchenId">
                  Kitchen Invite Code <span className="text-red-500">*</span>
                </label>
                <input
                  id="kitchenId"
                  type="text"
                  required
                  className="bg-amber-50/60 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/20 font-mono tracking-wider font-bold text-amber-950 dark:text-amber-300 transition"
                  placeholder="e.g. 6-character code"
                  name="kitchenId"
                  value={inputData.kitchenId}
                  onChange={handleInputData}
                />
              </div>

              <div className="flex flex-col space-y-1.5">
                <label className="font-semibold text-xs uppercase tracking-wider text-gray-700 dark:text-slate-300" htmlFor="kitchenName">
                  Kitchen Name (Optional)
                </label>
                <input
                  id="kitchenName"
                  type="text"
                  className="bg-gray-50/80 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/10 transition"
                  placeholder="e.g. Home Kitchen"
                  name="kitchenName"
                  value={inputData.kitchenName}
                  onChange={handleInputData}
                />
              </div>
            </div>

            {/* Phone Number */}
            <div className="flex flex-col space-y-1.5">
              <label className="font-semibold text-xs uppercase tracking-wider text-gray-700 dark:text-slate-300 flex items-center gap-1" htmlFor="phoneNumber">
                <span>Mobile Number</span>
                <span className="text-red-500">*</span>
              </label>
              <input
                id="phoneNumber"
                type="tel"
                required
                className="bg-gray-50/80 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-amber-500/10 transition"
                placeholder="e.g. 9876543210"
                name="phoneNumber"
                value={inputData.phoneNumber}
                onChange={handleInputData}
              />
            </div>

            <div className="pt-2">
              <button
                className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl py-3 font-bold text-sm text-center w-full shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer disabled:opacity-50 hover-lift"
                type="submit"
                disabled={loading}
              >
                {loading ? "Joining Kitchen..." : "Join Kitchen"}
              </button>
            </div>
          </form>

          <div className="text-center pt-5 text-xs text-gray-500 dark:text-slate-400 border-t border-gray-100 dark:border-slate-800 mt-6 space-y-2">
            <div>
              <span>Already have an account? </span>
              <Link to="/signin" className="font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300">
                Sign In
              </Link>
            </div>
            <div>
              <span>Want to create a new kitchen instead? </span>
              <Link to="/signup" className="font-bold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300">
                Create Kitchen
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterToKitchen;
