import { useState } from 'react';
import { ChevronUp, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';
import { Header } from './components/Header';
import { StorefrontView } from './components/StorefrontView';
import { OrdersView } from './components/OrdersView';
import { SellerStudioView } from './components/SellerStudioView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AuthProfileView } from './components/AuthProfileView';
import { SellerAuthView } from './components/SellerAuthView';
import { ManagementAuthView } from './components/ManagementAuthView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CartToast } from './components/CartToast';
import { BrandLogo } from './components/BrandLogo';
import type { ActiveView, Product, ProductCategory } from './types/marketplace';

function MarketplaceShell() {
  const { notice, clearNotice, isAuthenticated, isSeller, isAdmin } = useMarketplace();
  const [activeView, setActiveView] = useState<ActiveView>('storefront');
  const [buyerAuthTab, setBuyerAuthTab] = useState<'login' | 'register'>('login');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const openBuyerAuth = (tab: 'login' | 'register') => {
    setBuyerAuthTab(tab);
    setActiveView('account');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Header
        activeView={activeView}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        onSearchChange={setSearchQuery}
        onCategoryChange={setSelectedCategory}
        onNavigate={(view) => {
          if (view === 'account') {
            setBuyerAuthTab('login');
          }
          setActiveView(view);
        }}
        onRequireAuth={openBuyerAuth}
        onOpenCart={() => setCartOpen(true)}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`border-b text-xs sm:text-sm ${
            notice.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : notice.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-slate-900'
          }`}
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={clearNotice}
              aria-label="Dismiss notification"
              className="p-1 hover:opacity-75 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'storefront' && (
          <StorefrontView
            searchQuery={searchQuery}
            selectedCategory={selectedCategory}
            onSearchChange={setSearchQuery}
            onCategoryChange={setSelectedCategory}
            onSelectProduct={setSelectedProduct}
          />
        )}
        {activeView === 'orders' && (
          <OrdersView onNavigate={setActiveView} onRequireAuth={openBuyerAuth} />
        )}
        {activeView === 'seller' && <SellerStudioView onNavigate={setActiveView} />}
        {activeView === 'admin' && <AdminConsoleView onNavigate={setActiveView} />}
        {activeView === 'account' && (
          <AuthProfileView onNavigate={setActiveView} defaultTab={buyerAuthTab} />
        )}
        {activeView === 'seller_auth' && <SellerAuthView onNavigate={setActiveView} />}
        {activeView === 'management_auth' && <ManagementAuthView onNavigate={setActiveView} />}
      </main>

      {/* Amazon-inspired Back to Top Bar */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="w-full py-3 bg-[#232F3E] hover:bg-[#2c3b4d] text-xs font-medium text-slate-200 hover:text-white transition-colors flex items-center justify-center gap-1.5"
      >
        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Back to top</span>
      </button>

      {/* Clean Dark Amazon-inspired Footer */}
      <footer className="bg-[#131921] text-slate-300 border-t border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-9 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs">
          <div>
            <BrandLogo size="sm" variant="dark" />
            <p className="mt-2.5 text-slate-400 max-w-sm leading-relaxed">
              Factory-direct marketplace connecting buyers directly with verified sellers and
              manufacturers across India and worldwide.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('storefront')}
              className="text-slate-300 hover:text-white transition-colors"
            >
              Products
            </button>
            <button
              type="button"
              onClick={() => openBuyerAuth('login')}
              className="text-slate-300 hover:text-white transition-colors"
            >
              {isAuthenticated ? 'Your Account' : 'Buyer Sign In'}
            </button>
            <button
              type="button"
              data-testid="footer-seller-login"
              onClick={() => setActiveView(isSeller ? 'seller' : 'seller_auth')}
              className="font-medium text-amber-300 hover:text-amber-200 transition-colors"
            >
              Seller Login
            </button>
            <button
              type="button"
              data-testid="footer-management-login"
              onClick={() => setActiveView(isAdmin ? 'admin' : 'management_auth')}
              className="font-medium text-slate-300 hover:text-white transition-colors"
            >
              Management / Admin Login
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddedToCart={() => {}}
        onBuyNow={() => setCartOpen(true)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderComplete={() => setActiveView('orders')}
        onRequireAuth={openBuyerAuth}
      />

      <CartToast onOpenCart={() => setCartOpen(true)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceProvider>
        <MarketplaceShell />
      </MarketplaceProvider>
    </ErrorBoundary>
  );
}
