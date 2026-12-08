import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  LogIn,
  LogOut,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import type { ActiveView, ProductCategory } from '../types/marketplace';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  activeView: ActiveView;
  searchQuery: string;
  selectedCategory: ProductCategory | 'All';
  onSearchChange: (query: string) => void;
  onCategoryChange: (category: ProductCategory | 'All') => void;
  onNavigate: (view: ActiveView) => void;
  onRequireAuth: (tab: 'login' | 'register') => void;
  onOpenCart: () => void;
}

const DEPARTMENTS: Array<ProductCategory | 'All'> = [
  'All',
  'Audio',
  'Kitchen',
  'Workspace',
  'Lighting',
  'Peripherals',
];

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

export function Header({
  activeView,
  searchQuery,
  selectedCategory,
  onSearchChange,
  onCategoryChange,
  onNavigate,
  onRequireAuth,
  onOpenCart,
}: HeaderProps) {
  const {
    cart,
    isAuthenticated,
    isSeller,
    isAdmin,
    userProfile,
    signInWithGoogle,
    signOutUser,
  } = useMarketplace();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const bagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [accountMenuOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeView !== 'storefront') {
      onNavigate('storefront');
    }
  };

  const handleDepartmentSelect = (dept: ProductCategory | 'All') => {
    onCategoryChange(dept);
    if (activeView !== 'storefront') {
      onNavigate('storefront');
    }
  };

  return (
    <header className="sticky top-0 z-30 shadow-xs">
      {/* Amazon-inspired Clean Primary Top Bar */}
      <div className="bg-[#131921] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-5">
          {/* Zone 1: Brand Logo */}
          <button
            type="button"
            onClick={() => {
              onCategoryChange('All');
              onSearchChange('');
              onNavigate('storefront');
            }}
            aria-label="A-to-Z Home"
            className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 rounded-lg py-1"
          >
            <BrandLogo variant="dark" />
          </button>

          {/* Zone 2: Integrated Amazon-style Category + Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Search A-to-Z catalog"
            className="flex-1 max-w-2xl flex items-stretch bg-white rounded-lg overflow-hidden ring-2 ring-transparent focus-within:ring-amber-400 transition-shadow"
          >
            <label htmlFor="header-dept-select" className="sr-only">
              Search department
            </label>
            <select
              id="header-dept-select"
              value={selectedCategory}
              onChange={(e) => handleDepartmentSelect(e.target.value as ProductCategory | 'All')}
              className="hidden sm:block pl-3 pr-2 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 border-r border-slate-200 focus:outline-none cursor-pointer"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <div className="relative flex-1 flex items-center">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'storefront') {
                    onNavigate('storefront');
                  }
                }}
                placeholder="Search A-to-Z products, brands, or sellers..."
                aria-label="Search products"
                className="w-full pl-3.5 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="submit"
              aria-label="Submit search"
              className="px-3.5 bg-amber-400 hover:bg-amber-500 text-slate-950 transition-colors flex items-center justify-center shrink-0"
            >
              <Search className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
            </button>
          </form>

          {/* Zone 3: Account Person Icon Dropdown + Orders + Cart */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Person Icon Account Dropdown */}
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                data-testid="nav-account-menu"
                aria-label={
                  isAuthenticated && userProfile
                    ? `Account menu for ${userProfile.displayName}`
                    : 'Account login or create account'
                }
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 h-10 px-2.5 sm:px-3 rounded-lg border border-slate-700/80 bg-slate-800/60 hover:bg-slate-800 hover:border-slate-500 text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                <User className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span className="hidden md:flex flex-col items-start leading-tight text-left">
                  <span className="text-[10px] text-slate-300 font-normal">
                    {isAuthenticated && userProfile
                      ? `Hello, ${userProfile.displayName.split(' ')[0]}`
                      : 'Hello, Sign in'}
                  </span>
                  <span className="text-xs font-semibold text-white inline-flex items-center gap-0.5">
                    Account
                    <ChevronDown className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  </span>
                </span>
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  data-testid="nav-account-dropdown"
                  className="absolute right-0 mt-2 w-64 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-xl py-2.5 z-40"
                >
                  {!isAuthenticated || !userProfile ? (
                    <div className="px-3.5 py-1 space-y-2.5">
                      <div className="pb-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900">Your A-to-Z Account</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Sign in with Email & Password or Google
                        </p>
                      </div>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="menu-signin"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onRequireAuth('login');
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg transition-colors"
                      >
                        <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Sign In</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="menu-google-login"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          signInWithGoogle('buyer');
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                      >
                        <GoogleIcon />
                        <span>Continue with Google</span>
                      </button>

                      <div className="pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="menu-create-account"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onRequireAuth('register');
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:bg-blue-50/70 rounded-lg transition-colors"
                        >
                          <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>New customer? Create Account</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {userProfile.displayName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{userProfile.email}</p>
                      </div>

                      <div className="py-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onNavigate('account');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          <User className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>Your Profile</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onNavigate('orders');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          <Package className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          <span>Your Orders</span>
                        </button>

                        {isSeller && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onNavigate('seller');
                            }}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <Store className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            <span>Seller Studio</span>
                          </button>
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onNavigate('admin');
                            }}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            <span>Management Console</span>
                          </button>
                        )}
                      </div>

                      <div className="pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            signOutUser();
                            onNavigate('storefront');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Returns & Orders quick link (when authenticated) */}
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className={`hidden lg:flex flex-col items-start leading-tight px-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'orders'
                    ? 'border-amber-400/70 bg-slate-800 text-white'
                    : 'border-transparent hover:border-slate-700 text-slate-200 hover:text-white'
                }`}
              >
                <span className="text-[10px] text-slate-300">Returns</span>
                <span className="text-xs font-semibold text-white">& Orders</span>
              </button>
            )}

            {/* Cart Button */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping cart, ${bagCount} items`}
              className="inline-flex items-center gap-2 h-10 px-3 sm:px-3.5 text-sm font-semibold text-white border border-slate-700/80 bg-slate-800/60 hover:bg-slate-800 hover:border-amber-400/70 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <ShoppingCart className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span className="hidden sm:inline text-xs font-semibold">Cart</span>
              <span className="font-mono tabular-nums text-xs font-bold bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded min-w-[1.35rem] text-center">
                {bagCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Slim Secondary Department Strip */}
      <div className="bg-[#232F3E] text-slate-200 border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-4">
          <nav
            aria-label="Shop by department"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
          >
            {DEPARTMENTS.map((dept) => {
              const active = activeView === 'storefront' && selectedCategory === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => handleDepartmentSelect(dept)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white/12 text-amber-300 font-semibold'
                      : 'text-slate-200 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {dept === 'All' ? 'All Products' : dept}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isSeller && (
              <button
                type="button"
                onClick={() => onNavigate('seller')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'seller'
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-amber-300 hover:bg-white/10'
                }`}
              >
                Seller Studio
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'admin'
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-amber-300 hover:bg-white/10'
                }`}
              >
                Management
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
