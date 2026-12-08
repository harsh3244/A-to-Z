import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  validateEmailPasswordLogin,
  validateRegistrationForm,
  type RegistrationFormInput,
} from '../utils/commerce';
import type { ActiveView, SellerType } from '../types/marketplace';

interface SellerAuthViewProps {
  onNavigate: (view: ActiveView) => void;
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

export function SellerAuthView({ onNavigate }: SellerAuthViewProps) {
  const {
    isAuthenticated,
    userProfile,
    signInWithGoogle,
    registerWithGoogle,
    signInWithEmailPassword,
    registerWithEmailPassword,
    signOutUser,
  } = useMarketplace();

  const [tab, setTab] = useState<'login' | 'register'>('register');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginErrors, setLoginErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState<RegistrationFormInput>({
    displayName: '',
    role: 'seller',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    defaultAddress: '',
    shopName: '',
    sellerType: 'Manufacturer',
    shopCity: '',
    shopCountry: '',
    returnPolicyDays: '30',
    shopDescription: '',
  });
  const [showRegPass, setShowRegPass] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (isAuthenticated && userProfile?.role === 'seller') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-10 h-10 text-amber-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Seller Session Active
        </h1>
        <p className="text-sm text-slate-600">
          You are signed in as <strong className="text-slate-900">{userProfile.displayName}</strong>.
          Manage your shop profile, inventory, and fulfillment orders inside Seller Studio.
        </p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('seller')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg"
          >
            Go to Seller Studio
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (isAuthenticated && userProfile && userProfile.role !== 'seller') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Building2 className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Seller Portal Requires a Seller Account
        </h1>
        <p className="text-sm text-slate-600">
          You are currently signed in as <strong className="text-slate-900">{userProfile.displayName}</strong>{' '}
          ({userProfile.role}). Sign out first to sign in or register a separate A-to-Z Seller shop.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => signOutUser()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign Out & Open Seller Login
          </button>
          <button
            type="button"
            onClick={() => onNavigate('storefront')}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  const handleSellerEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateEmailPasswordLogin({ email: loginEmail, password: loginPassword });
    if (Object.keys(errs).length > 0) {
      setLoginErrors(errs);
      return;
    }
    setLoginErrors({});
    setSubmitting(true);
    try {
      const ok = await signInWithEmailPassword(loginEmail, loginPassword, 'seller');
      if (ok) {
        onNavigate('seller');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSellerGoogleLogin = async () => {
    setSubmitting(true);
    try {
      const ok = await signInWithGoogle('seller');
      if (ok) {
        onNavigate('seller');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSeller = async (mode: 'email' | 'google') => {
    const payload: RegistrationFormInput = { ...form, role: 'seller' };
    const errs = validateRegistrationForm(payload, mode);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const ok =
        mode === 'google'
          ? await registerWithGoogle(payload)
          : await registerWithEmailPassword(payload);
      if (ok) {
        onNavigate('seller');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-semibold text-amber-700">A-to-Z Seller & Manufacturer Portal</p>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Sell directly to buyers on A-to-Z.
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Dedicated storefront onboarding for manufacturers and authorized sellers. Register
              with Email & Password or Google to manage your catalog, inventory, and orders from
              Seller Studio.
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <div className="flex items-start gap-3">
              <Store className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900 text-sm">Dedicated Seller Studio</p>
                <p className="mt-0.5 leading-relaxed">
                  Isolated from guest and buyer browsing. Manage SKU catalog, live stock, and
                  dispatch milestones.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900 text-sm">Transparent 96% Payouts</p>
                <p className="mt-0.5 leading-relaxed">
                  Automated settlement schedules overseen by the A-to-Z management team.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
          <div
            role="tablist"
            aria-label="Seller authentication mode"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => {
                setTab('register');
                setLoginErrors({});
              }}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register Seller Shop
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setErrors({});
              }}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Existing Seller Sign In
            </button>
          </div>

          {tab === 'login' ? (
            <div className="mt-6 space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Seller Studio Sign In
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Sign in with your Seller Email ID & password or Google account.
                </p>
              </div>

              <form onSubmit={handleSellerEmailLogin} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="seller-login-email"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Business Email ID
                  </label>
                  <input
                    id="seller-login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="seller@yourshop.in"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                  />
                  {loginErrors.email && (
                    <p className="mt-1 text-xs text-red-600">{loginErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="seller-login-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="seller-login-password"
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
                  disabled={submitting}
                  data-testid="seller-email-signin-btn"
                  className="w-full py-2.5 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Signing in...' : 'Sign In to Seller Studio'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-400">or</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              <button
                type="button"
                disabled={submitting}
                data-testid="seller-google-signin-btn"
                onClick={handleSellerGoogleLogin}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                <GoogleIcon />
                <span>Sign In as Seller with Google</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRegisterSeller('email');
              }}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Seller & Shop Registration
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Enter your shop details and set an Email & Password — or register directly with
                  Google.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="seller-shop-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Shop / Business Name
                  </label>
                  <input
                    id="seller-shop-name"
                    type="text"
                    value={form.shopName || ''}
                    onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                    placeholder="Solis Precision Audio"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.shopName && (
                    <p className="mt-1 text-xs text-red-600">{errors.shopName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="seller-owner-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Owner / Contact Person Name
                  </label>
                  <input
                    id="seller-owner-name"
                    type="text"
                    value={form.displayName}
                    onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                    placeholder="Vikram Mehta"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.displayName && (
                    <p className="mt-1 text-xs text-red-600">{errors.displayName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="seller-phone"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Business Contact No.
                  </label>
                  <input
                    id="seller-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98111 22334"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
                </div>

                <div>
                  <label
                    htmlFor="seller-type"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Seller Classification
                  </label>
                  <select
                    id="seller-type"
                    value={form.sellerType || 'Manufacturer'}
                    onChange={(e) =>
                      setForm({ ...form, sellerType: e.target.value as SellerType })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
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
                    htmlFor="seller-returns"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Return Policy (Days)
                  </label>
                  <input
                    id="seller-returns"
                    type="number"
                    min={0}
                    max={90}
                    value={form.returnPolicyDays || '30'}
                    onChange={(e) => setForm({ ...form, returnPolicyDays: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.returnPolicyDays && (
                    <p className="mt-1 text-xs text-red-600">{errors.returnPolicyDays}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="seller-city"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Dispatch City
                  </label>
                  <input
                    id="seller-city"
                    type="text"
                    value={form.shopCity || ''}
                    onChange={(e) => setForm({ ...form, shopCity: e.target.value })}
                    placeholder="Bengaluru"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.shopCity && (
                    <p className="mt-1 text-xs text-red-600">{errors.shopCity}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="seller-country"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Country
                  </label>
                  <input
                    id="seller-country"
                    type="text"
                    value={form.shopCountry || ''}
                    onChange={(e) => setForm({ ...form, shopCountry: e.target.value })}
                    placeholder="India"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.shopCountry && (
                    <p className="mt-1 text-xs text-red-600">{errors.shopCountry}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="seller-desc"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Shop & Product Line Details (Optional)
                  </label>
                  <textarea
                    id="seller-desc"
                    rows={2}
                    value={form.shopDescription || ''}
                    onChange={(e) => setForm({ ...form, shopDescription: e.target.value })}
                    placeholder="Describe what your factory manufactures and ships directly..."
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-800">
                    Set Seller Email & Password (for Email login)
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="seller-reg-email"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Business Email ID
                  </label>
                  <input
                    id="seller-reg-email"
                    type="email"
                    autoComplete="email"
                    value={form.email || ''}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="ops@solis-audio.in"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                </div>

                <div>
                  <label
                    htmlFor="seller-reg-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Set Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="seller-reg-password"
                      type={showRegPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.password || ''}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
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
                  {errors.password && (
                    <p className="mt-1 text-xs text-red-600">{errors.password}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="seller-reg-confirm-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="seller-reg-confirm-password"
                    type={showRegPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.confirmPassword || ''}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="Re-enter password"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-amber-500"
                  />
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600">{errors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <div className="pt-2 space-y-3">
                <button
                  type="submit"
                  disabled={submitting}
                  data-testid="seller-email-register-btn"
                  className="w-full py-2.5 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting
                    ? 'Creating Seller Account...'
                    : 'Create Seller Account with Email & Password'}
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-xs text-slate-400">or</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  data-testid="seller-google-register-btn"
                  onClick={() => handleRegisterSeller('google')}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <GoogleIcon />
                  <span>Register Shop with Google</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
