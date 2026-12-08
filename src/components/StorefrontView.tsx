import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Minus,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  FREE_SHIPPING_THRESHOLD,
  filterAndSortProducts,
  formatCurrency,
  type CatalogSort,
} from '../utils/commerce';
import type { Product, ProductCategory } from '../types/marketplace';
import { ProductImage } from './ProductImage';

interface StorefrontViewProps {
  searchQuery: string;
  selectedCategory: ProductCategory | 'All';
  onSearchChange: (query: string) => void;
  onCategoryChange: (category: ProductCategory | 'All') => void;
  onSelectProduct: (product: Product) => void;
}

const CATEGORIES: Array<ProductCategory | 'All'> = [
  'All',
  'Audio',
  'Kitchen',
  'Workspace',
  'Lighting',
  'Peripherals',
];

const SORT_LABELS: Record<CatalogSort, string> = {
  featured: 'Most Popular',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  rating_desc: 'Top Rated',
};

export function StorefrontView({
  searchQuery,
  selectedCategory,
  onSearchChange,
  onCategoryChange,
  onSelectProduct,
}: StorefrontViewProps) {
  const { products, shops, cart, addToCart, updateCartQuantity } = useMarketplace();
  const [sortBy, setSortBy] = useState<CatalogSort>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(event.target as Node)) {
        setFilterOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFilterOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [filterOpen]);

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (sortBy !== 'featured' ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const resetFilters = () => {
    onCategoryChange('All');
    setSortBy('featured');
    setInStockOnly(false);
  };

  const cartQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [cart]);

  const visibleProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        query: searchQuery,
        category: selectedCategory,
        sortBy,
        inStockOnly,
      }),
    [products, searchQuery, selectedCategory, sortBy, inStockOnly]
  );

  const activeShops = useMemo(
    () => shops.filter((s) => s.status === 'active'),
    [shops]
  );

  return (
    <div className="bg-[#F8FAFC]">
      {/* Direct Products Catalog */}
      <section id="catalog" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-14">
        <h1 className="sr-only">A-to-Z Products</h1>

        {/* Compact Amazon-style Results & Filter Toolbar */}
        <div ref={filterWrapRef} className="relative">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {visibleProducts.length}
              </span>
              <span>
                {visibleProducts.length === 1 ? 'result' : 'results'}
                {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
                {searchQuery.trim() ? ` for "${searchQuery.trim()}"` : ''}
              </span>

              {(activeFilterCount > 0 || searchQuery.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    resetFilters();
                  }}
                  className="text-blue-700 hover:text-blue-800 font-medium ml-1"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <label htmlFor="catalog-sort-inline" className="sr-only">
                Sort by
              </label>
              <select
                id="catalog-sort-inline"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CatalogSort)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <button
                type="button"
                data-testid="catalog-filter-toggle"
                aria-expanded={filterOpen}
                aria-controls="catalog-filter-panel"
                onClick={() => setFilterOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  filterOpen || activeFilterCount > 0
                    ? 'border-amber-500 bg-amber-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[1.15rem] h-4 px-1 text-[10px] font-mono tabular-nums font-bold rounded bg-slate-900 text-amber-400">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Expandable Filter Panel */}
          {filterOpen && (
            <div
              id="catalog-filter-panel"
              data-testid="catalog-filter-panel"
              className="mt-2.5 p-4 sm:p-5 bg-white border border-slate-200 rounded-xl shadow-xs grid grid-cols-1 md:grid-cols-12 gap-5 items-end"
            >
              <div className="md:col-span-6">
                <p className="text-xs font-semibold text-slate-700 mb-2">Department</p>
                <div
                  role="tablist"
                  aria-label="Filter catalog by category"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {CATEGORIES.map((category) => {
                    const active = selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onCategoryChange(category)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-900'
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="catalog-sort"
                  className="block text-xs font-semibold text-slate-700 mb-2"
                >
                  Sort By
                </label>
                <select
                  id="catalog-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CatalogSort)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-amber-500"
                >
                  <option value="featured">Most Popular</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-4 pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-amber-500"
                  />
                  <span>In stock only</span>
                </label>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active Filter Chips when collapsed */}
          {!filterOpen && activeFilterCount > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              {selectedCategory !== 'All' && (
                <button
                  type="button"
                  onClick={() => onCategoryChange('All')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 hover:border-slate-300 text-slate-800 rounded-md"
                >
                  <span>Department: {selectedCategory}</span>
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
              {sortBy !== 'featured' && (
                <button
                  type="button"
                  onClick={() => setSortBy('featured')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 hover:border-slate-300 text-slate-800 rounded-md"
                >
                  <span>{SORT_LABELS[sortBy]}</span>
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => setInStockOnly(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 hover:border-slate-300 text-slate-800 rounded-md"
                >
                  <span>In stock only</span>
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Product Grid — Clean Amazon-inspired cards (no ratings on homepage cards) */}
        {visibleProducts.length === 0 ? (
          <div
            data-testid={products.length === 0 ? 'empty-catalog-state' : 'empty-search-state'}
            className="mt-6 py-16 px-6 text-center border border-slate-200 rounded-xl bg-white"
          >
            {products.length === 0 ? (
              <>
                <p className="font-display text-lg font-semibold text-slate-900">
                  No products listed yet
                </p>
                <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                  The catalog is ready for your own products. Sign in through Seller Login in the
                  footer to publish items from Seller Studio.
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-lg font-semibold text-slate-900">
                  No matching products found
                </p>
                <p className="mt-1.5 text-sm text-slate-600">
                  Try clearing your search or switching to another department.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    resetFilters();
                  }}
                  className="mt-5 px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Reset Filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div
            data-testid="product-grid"
            className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6"
          >
            {visibleProducts.map((product) => {
              const savingsPct =
                product.compareAtPrice && product.compareAtPrice > product.price
                  ? Math.round(
                      ((product.compareAtPrice - product.price) / product.compareAtPrice) * 100
                    )
                  : 0;
              const inCartQty = cartQtyByProductId.get(product.id) ?? 0;
              const freeDelivery = product.price >= FREE_SHIPPING_THRESHOLD;

              return (
                <article
                  key={product.id}
                  className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-all duration-200 hover:shadow-md hover:border-slate-300"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="block w-full aspect-[4/3] bg-slate-100 overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-amber-500"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate font-medium text-slate-600">
                        {product.shopName}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {product.category}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="mt-1.5 text-left font-display text-base font-semibold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2 leading-snug"
                    >
                      {product.title}
                    </button>

                    <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>

                    {/* Amazon-style INR Pricing & Free Delivery Clarity */}
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-1">
                      <div className="flex items-baseline flex-wrap gap-2">
                        {savingsPct > 0 && (
                          <span className="text-sm font-semibold text-rose-600 font-mono tabular-nums">
                            -{savingsPct}%
                          </span>
                        )}
                        <span className="font-mono tabular-nums text-xl font-bold text-slate-900">
                          {formatCurrency(product.price)}
                        </span>
                      </div>

                      {product.compareAtPrice && product.compareAtPrice > product.price && (
                        <p className="text-xs text-slate-500">
                          M.R.P.:{' '}
                          <span className="font-mono tabular-nums line-through">
                            {formatCurrency(product.compareAtPrice)}
                          </span>
                        </p>
                      )}

                      <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          {freeDelivery ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                              <span>FREE Delivery</span>
                            </>
                          ) : (
                            <>
                              <Truck className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                              <span>Direct Delivery</span>
                            </>
                          )}
                        </span>

                        <span
                          className={`font-medium ${
                            product.stock <= 0
                              ? 'text-red-600'
                              : product.stock <= 8
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {product.stock <= 0
                            ? 'Out of stock'
                            : product.stock <= 8
                            ? `Only ${product.stock} left`
                            : 'In stock'}
                        </span>
                      </div>
                    </div>

                    {/* Full-width Add to Cart / Inline Quantity Stepper */}
                    <div className="mt-4 pt-1">
                      {product.stock <= 0 ? (
                        <button
                          type="button"
                          disabled
                          className="w-full py-2.5 px-4 text-xs font-semibold text-slate-500 bg-slate-100 cursor-not-allowed rounded-lg"
                        >
                          Currently Unavailable
                        </button>
                      ) : inCartQty > 0 ? (
                        <div
                          data-testid={`cart-qty-${product.id}`}
                          className="w-full flex items-center justify-between bg-slate-900 text-white rounded-lg overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(product.id, inCartQty - 1)}
                            aria-label={`Decrease quantity of ${product.title}`}
                            className="px-4 py-2.5 hover:bg-slate-800 transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                            <span
                              data-testid={`cart-qty-value-${product.id}`}
                              aria-label={`${inCartQty} in cart`}
                              className="font-mono tabular-nums text-sm font-bold text-amber-400"
                            >
                              {inCartQty}
                            </span>
                            <span>in cart</span>
                          </span>
                          <button
                            type="button"
                            disabled={inCartQty >= product.stock}
                            onClick={() => addToCart(product, 1)}
                            aria-label={`Increase quantity of ${product.title}`}
                            className="px-4 py-2.5 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToCart(product, 1)}
                          aria-label={`Add ${product.title} to cart`}
                          className="w-full py-2.5 px-4 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg transition-colors"
                        >
                          Add to Cart
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Verified Manufacturers Directory */}
      <section className="border-t border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Verified Sellers & Manufacturers on A-to-Z
            </h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
              Buy directly from verified workshops and factories with transparent return windows and
              buyer-protected payments.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {activeShops.slice(0, 3).map((shop) => (
              <div
                key={shop.id}
                className="bg-slate-50/70 border border-slate-200 rounded-xl p-5 flex flex-col"
              >
                <div className="text-xs text-slate-500">
                  {shop.sellerType} · {shop.city}, {shop.country}
                </div>
                <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
                  {shop.name}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed flex-1">
                  {shop.description}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    {shop.returnPolicyDays}-day returns
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    Direct Dispatch
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
