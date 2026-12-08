import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Package,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  formatCurrency,
  validateEmailPasswordLogin,
  validateProfileForm,
  validateRegistrationForm,
  validateShopForm,
  type ProfileFormInput,
  type RegistrationFormInput,
  type ShopFormInput,
} from '../utils/commerce';
import type { ActiveView, SellerType } from '../types/marketplace';

interface AuthProfileViewProps {
  onNavigate: (view: ActiveView) => void;
  defaultTab?: 'login' | 'register';
}

const SELLER_TYPES: SellerType[] = ['Manufacturer', 'Factory Direct', 'Authorized Brand'];

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthProfileView({ onNavigate, defaultTab = 'login' }: AuthProfileViewProps) {
  const {
    isAuthenticated,
    isLiveSync,
    firebaseConnected,
    userProfile,
    activeUserId,
    activeSellerId,
    orders,
    shops,
    products,
    signInWithGoogle,
    registerWithGoogle,
    signInWithEmailPassword,
    registerWithEmailPassword,
    updateUserProfile,
    saveShop,
    signOutUser,
  } = useMarketplace();

  const [authTab, setAuthTab] = useState<'login' | 'register'>(defaultTab);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginErrors, setLoginErrors] = useState<Record<string, string>>({});
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [regForm, setRegForm] = useState<RegistrationFormInput>({
    displayName: '',
    role: 'buyer',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    defaultAddress: '',
  });
  const [showRegPass, setShowRegPass] = useState(false);
  const [regErrors, setRegErrors] = useState<Record<string, string>>({});

  const [profileForm, setProfileForm] = useState<ProfileFormInput>({
    displayName: userProfile?.displayName || '',
    role: userProfile?.role || 'buyer',
    phone: userProfile?.phone || '',
    defaultAddress: userProfile?.defaultAddress || '',
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});

  const sellerShop = useMemo(
    () => shops.find((s) => s.ownerId === activeSellerId),
    [shops, activeSellerId]
  );

  const [shopForm, setShopForm] = useState<ShopFormInput>({
    name: sellerShop?.name || '',
    sellerType: sellerShop?.sellerType || 'Manufacturer',
    city: sellerShop?.city || '',
    country: sellerShop?.country || '',
    description: sellerShop?.description || '',
    returnPolicyDays: String(sellerShop?.returnPolicyDays ?? 30),
  });
  const [shopErrors, setShopErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setAuthTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (!userProfile) return;
    setProfileForm({
      displayName: userProfile.displayName,
      role: userProfile.role,
      phone: userProfile.phone || '',
      defaultAddress: userProfile.defaultAddress || '',
    });
  }, [userProfile]);

  useEffect(() => {
    if (!sellerShop) {
      setShopForm({
        name: '',
        sellerType: 'Manufacturer',
        city: '',
        country: '',
        description: '',
        returnPolicyDays: '30',
      });
      return;
    }
    setShopForm({
      name: sellerShop.name,
      sellerType: sellerShop.sellerType,
      city: sellerShop.city,
      country: sellerShop.country,
      description: sellerShop.description,
      returnPolicyDays: String(sellerShop.returnPolicyDays),
    });
  }, [sellerShop]);

  const buyerOrders = useMemo(
    () => orders.filter((o) => o.buyerId === activeUserId),
    [orders, activeUserId]
  );

  const sellerProductCount = useMemo(
    () => (sellerShop ? products.filter((p) => p.shopId === sellerShop.id).length : 0),
    [products, sellerShop]
  );

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateEmailPasswordLogin({ email: loginEmail, password: loginPassword });
    if (Object.keys(errs).length > 0) {
      setLoginErrors(errs);
      return;
    }
    setLoginErrors({});
    setSubmittingAuth(true);
    try {
      await signInWithEmailPassword(loginEmail, loginPassword, 'buyer');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleRegisterBuyerWithEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: RegistrationFormInput = { ...regForm, role: 'buyer' };
    const errs = validateRegistrationForm(payload, 'email');
    if (Object.keys(errs).length > 0) {
      setRegErrors(errs);
      return;
    }
    setRegErrors({});
    setSubmittingAuth(true);
    try {
      await registerWithEmailPassword(payload);
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleRegisterBuyerWithGoogle = async () => {
    const payload: RegistrationFormInput = { ...regForm, role: 'buyer' };
    const errs = validateRegistrationForm(payload, 'google');
    if (Object.keys(errs).length > 0) {
      setRegErrors(errs);
      return;
    }
    setRegErrors({});
    setSubmittingAuth(true);
    try {
      await registerWithGoogle(payload);
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateProfileForm(profileForm);
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setProfileErrors({});
    await updateUserProfile(profileForm);
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateShopForm(shopForm);
    if (Object.keys(errs).length > 0) {
      setShopErrors(errs);
      return;
    }
    setShopErrors({});
    await saveShop(shopForm, sellerShop?.id);
  };

  // Unauthenticated View: Dedicated Buyer Login & Registration Page (Email/Password + Google)
  if (!isAuthenticated || !userProfile) {
    return (
      <div className="max-w-[1080px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Buyer Benefits */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold text-amber-700">A-to-Z Buyer Account</p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Sign in or create your A-to-Z account.
              </h1>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Sign in with your Email ID & Password or Google account to unlock fast checkout,
                saved delivery addresses, live shipment tracking, and verified customer reviews.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div className="flex items-start gap-3">
                <ShoppingBag className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Fast Factory-Direct Checkout
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Save your delivery address and phone number once for quick Card, UPI, or Cash on
                    Delivery orders.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Order Tracking & Buyer Protection
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Track every order from factory dispatch to doorstep delivery with transparent
                    return windows.
                  </p>
                </div>
              </div>
            </div>

            {!firebaseConnected && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Firestore connectivity reported offline mode. Check your network connection before
                signing in.
              </p>
            )}
          </div>

          {/* Right Column: Buyer Login & Registration Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
            <div
              role="tablist"
              aria-label="Buyer authentication mode"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => {
                  setAuthTab('login');
                  setRegErrors({});
                }}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  authTab === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'register'}
                onClick={() => {
                  setAuthTab('register');
                  setLoginErrors({});
                }}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  authTab === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {authTab === 'login' ? (
              <div className="mt-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Sign in to A-to-Z
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Use your Email ID and password, or continue with Google.
                  </p>
                </div>

                <form onSubmit={handleEmailLogin} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="buyer-login-email"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Email ID
                    </label>
                    <input
                      id="buyer-login-email"
                      type="email"
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                    />
                    {loginErrors.email && (
                      <p className="mt-1 text-xs text-red-600">{loginErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="buyer-login-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="buyer-login-password"
                        type={showLoginPass ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-3 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPass((v) => !v)}
                        aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showLoginPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {loginErrors.password && (
                      <p className="mt-1 text-xs text-red-600">{loginErrors.password}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submittingAuth}
                    data-testid="buyer-email-signin-btn"
                    className="w-full py-2.5 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    {submittingAuth ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-xs text-slate-400">or</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={submittingAuth}
                  data-testid="buyer-google-signin-btn"
                  onClick={() => signInWithGoogle('buyer')}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <GoogleIcon />
                  <span>Continue with Google</span>
                </button>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span>New to A-to-Z?</span>
                  <button
                    type="button"
                    onClick={() => setAuthTab('register')}
                    className="font-semibold text-blue-700 hover:text-blue-800"
                  >
                    Create your A-to-Z account
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleRegisterBuyerWithEmail}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Create Buyer Account
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Register with your Email ID & password, or enter your contact details and verify
                    with Google.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="buyer-reg-name"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Full Name
                    </label>
                    <input
                      id="buyer-reg-name"
                      type="text"
                      value={regForm.displayName}
                      onChange={(e) => setRegForm({ ...regForm, displayName: e.target.value })}
                      placeholder="Riya Sharma"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    {regErrors.displayName && (
                      <p className="mt-1 text-xs text-red-600">{regErrors.displayName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="buyer-reg-phone"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Contact No.
                    </label>
                    <input
                      id="buyer-reg-phone"
                      type="tel"
                      value={regForm.phone}
                      onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                      placeholder="+91 98201 44510"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    {regErrors.phone && (
                      <p className="mt-1 text-xs text-red-600">{regErrors.phone}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="buyer-reg-address"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Delivery Address
                    </label>
                    <textarea
                      id="buyer-reg-address"
                      rows={2}
                      value={regForm.defaultAddress}
                      onChange={(e) => setRegForm({ ...regForm, defaultAddress: e.target.value })}
                      placeholder="Flat 402, Green Park Residency, Pune 411001"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    {regErrors.defaultAddress && (
                      <p className="mt-1 text-xs text-red-600">{regErrors.defaultAddress}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-800">
                      Set Email & Password (for Email login)
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="buyer-reg-email"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Email ID
                    </label>
                    <input
                      id="buyer-reg-email"
                      type="email"
                      autoComplete="email"
                      value={regForm.email || ''}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      placeholder="riya.sharma@example.com"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    {regErrors.email && (
                      <p className="mt-1 text-xs text-red-600">{regErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="buyer-reg-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Set Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="buyer-reg-password"
                        type={showRegPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regForm.password || ''}
                        onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                        placeholder="At least 6 characters"
                        className="w-full pl-3 pr-9 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        aria-label={showRegPass ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showRegPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {regErrors.password && (
                      <p className="mt-1 text-xs text-red-600">{regErrors.password}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="buyer-reg-confirm-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="buyer-reg-confirm-password"
                      type={showRegPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={regForm.confirmPassword || ''}
                      onChange={(e) =>
                        setRegForm({ ...regForm, confirmPassword: e.target.value })
                      }
                      placeholder="Re-enter password"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                    />
                    {regErrors.confirmPassword && (
                      <p className="mt-1 text-xs text-red-600">{regErrors.confirmPassword}</p>
                    )}
                  </div>
                </div>

                <div className="pt-2 space-y-3">
                  <button
                    type="submit"
                    disabled={submittingAuth}
                    data-testid="buyer-email-register-btn"
                    className="w-full py-2.5 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    {submittingAuth ? 'Creating Account...' : 'Create Account with Email & Password'}
                  </button>

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-1 border-t border-slate-200" />
                    <span className="px-3 text-xs text-slate-400">or</span>
                    <div className="flex-1 border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={submittingAuth}
                    data-testid="buyer-google-register-btn"
                    onClick={handleRegisterBuyerWithGoogle}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    <GoogleIcon />
                    <span>Create Account with Google</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Authenticated View: Role-Aware User Profile Management Page
  const roleLabel =
    userProfile.role === 'admin'
      ? 'Platform Admin'
      : userProfile.role === 'management'
      ? userProfile.managementRoleTitle || 'Management User'
      : userProfile.role === 'seller'
      ? 'Verified Seller'
      : 'Buyer Account';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500 flex items-center gap-2">
            <span>A-to-Z Profile</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-blue-700">{roleLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{isLiveSync ? 'Firebase Live Sync' : 'Active Session'}</span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            {userProfile.displayName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">{userProfile.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {!isLiveSync && (
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Connect Google Auth
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              signOutUser();
              onNavigate('storefront');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 5 Cols: Personal Details */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          noValidate
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-slate-900">Personal Details</h2>
            </div>
            <span className="text-xs font-medium text-slate-500">{roleLabel}</span>
          </div>

          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={profileForm.displayName}
              onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {profileErrors.displayName && (
              <p className="mt-1 text-xs text-red-600">{profileErrors.displayName}</p>
            )}
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-700">
              Contact No.
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              placeholder="+1 415 555 0148"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {profileErrors.phone && (
              <p className="mt-1 text-xs text-red-600">{profileErrors.phone}</p>
            )}
          </div>

          <div>
            <label htmlFor="profile-address" className="block text-xs font-medium text-slate-700">
              Default Delivery Address
            </label>
            <textarea
              id="profile-address"
              rows={2}
              value={profileForm.defaultAddress}
              onChange={(e) => setProfileForm({ ...profileForm, defaultAddress: e.target.value })}
              placeholder="410 Townsend St, Apt 3B, San Francisco, 94107"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {profileErrors.defaultAddress && (
              <p className="mt-1 text-xs text-red-600">{profileErrors.defaultAddress}</p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg transition-colors"
          >
            Save Profile Settings
          </button>

          <p className="text-xs text-slate-500 flex items-start gap-2 pt-2 border-t border-slate-100">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your contact details are stored privately in your account profile and never exposed to
              other users.
            </span>
          </p>
        </form>

        {/* Right 7 Cols: Role-Specific Workspace */}
        <div className="lg:col-span-7">
          {userProfile.role === 'buyer' && (
            <section
              aria-label="Buyer order history"
              data-testid="profile-buyer-orders"
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Package className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Buyer Order History ({buyerOrders.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Recent purchases directly from verified A-to-Z sellers
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                >
                  Open Full Tracker
                </button>
              </div>

              {buyerOrders.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-slate-900">No orders placed yet</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('storefront')}
                    className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                  >
                    Explore A-to-Z Catalog
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3 font-medium">Order</th>
                        <th className="px-6 py-3 font-medium">Items & Seller</th>
                        <th className="px-6 py-3 font-medium">Status</th>
                        <th className="px-6 py-3 font-medium text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {buyerOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-slate-50/50">
                          <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-900">
                            {order.orderNumber}
                          </td>
                          <td className="px-6 py-3.5">
                            <p className="font-medium text-slate-900 truncate max-w-[260px]">
                              {order.itemsSummary}
                            </p>
                            <p className="text-xs text-slate-500">
                              {order.shopName} · {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </td>
                          <td className="px-6 py-3.5 capitalize text-xs font-medium text-slate-700">
                            {order.status}
                          </td>
                          <td className="px-6 py-3.5 font-mono tabular-nums text-right font-semibold text-slate-900">
                            {formatCurrency(order.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {userProfile.role === 'seller' && (
            <section
              aria-label="Seller shop profile management"
              data-testid="profile-seller-shop"
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      {sellerShop ? 'Manage Shop Profile' : 'Register Your Seller Shop'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {sellerShop
                        ? `${sellerProductCount} active listings · Rating ${sellerShop.ratingAvg.toFixed(1)} (${sellerShop.ratingCount})`
                        : 'Set up your public storefront details to publish catalog items'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('seller')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                >
                  Open Seller Studio
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveShop} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="profile-shop-name"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Shop / Factory Name
                    </label>
                    <input
                      id="profile-shop-name"
                      type="text"
                      value={shopForm.name}
                      onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {shopErrors.name && (
                      <p className="mt-1 text-xs text-red-600">{shopErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-shop-type"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Seller Type
                    </label>
                    <select
                      id="profile-shop-type"
                      value={shopForm.sellerType}
                      onChange={(e) =>
                        setShopForm({ ...shopForm, sellerType: e.target.value as SellerType })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      {SELLER_TYPES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-shop-city"
                      className="block text-xs font-medium text-slate-700"
                    >
                      City
                    </label>
                    <input
                      id="profile-shop-city"
                      type="text"
                      value={shopForm.city}
                      onChange={(e) => setShopForm({ ...shopForm, city: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {shopErrors.city && (
                      <p className="mt-1 text-xs text-red-600">{shopErrors.city}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-shop-country"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Country
                    </label>
                    <input
                      id="profile-shop-country"
                      type="text"
                      value={shopForm.country}
                      onChange={(e) => setShopForm({ ...shopForm, country: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {shopErrors.country && (
                      <p className="mt-1 text-xs text-red-600">{shopErrors.country}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-shop-returns"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Return Policy (Days)
                    </label>
                    <input
                      id="profile-shop-returns"
                      type="number"
                      min={0}
                      max={90}
                      value={shopForm.returnPolicyDays}
                      onChange={(e) =>
                        setShopForm({ ...shopForm, returnPolicyDays: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {shopErrors.returnPolicyDays && (
                      <p className="mt-1 text-xs text-red-600">{shopErrors.returnPolicyDays}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-shop-desc"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Shop & Manufacturing Description
                  </label>
                  <textarea
                    id="profile-shop-desc"
                    rows={3}
                    value={shopForm.description}
                    onChange={(e) => setShopForm({ ...shopForm, description: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {shopErrors.description && (
                    <p className="mt-1 text-xs text-red-600">{shopErrors.description}</p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg transition-colors"
                  >
                    {sellerShop ? 'Update Shop Profile' : 'Save & Publish Shop'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {(userProfile.role === 'admin' || userProfile.role === 'management') && (
            <section
              aria-label="Management workspace access"
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {userProfile.role === 'admin'
                      ? 'Platform Admin Privileges'
                      : 'Approved Management User'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {userProfile.role === 'admin'
                      ? 'Full authority to approve Management access requests, adjudicate disputes, and disburse payouts.'
                      : `Role: ${userProfile.managementRoleTitle || 'Operations Manager'} · Authorized by Platform Admin`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                >
                  Open Management Console
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Access the A-to-Z System Management Console to oversee active shops, review buyer
                disputes, schedule seller settlements
                {userProfile.role === 'admin'
                  ? ', and approve or decline incoming Management account requests.'
                  : '.'}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
