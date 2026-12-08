import { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, Star, Truck, X, Zap } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { FREE_SHIPPING_THRESHOLD, formatCurrency } from '../utils/commerce';
import type { Product } from '../types/marketplace';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddedToCart: () => void;
  onBuyNow: () => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddedToCart,
  onBuyNow,
}: ProductDetailModalProps) {
  const { shops, reviews, cart, addToCart } = useMarketplace();
  const [quantity, setQuantity] = useState(1);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setQuantity(1);
    setActivePhotoIndex(0);
  }, [product?.id]);

  const galleryPhotos = useMemo(() => {
    if (!product) return [];
    if (product.images && product.images.length > 0) return product.images;
    return product.imageUrl ? [product.imageUrl] : [];
  }, [product]);

  const inCartQty = useMemo(
    () => (product ? cart.find((item) => item.productId === product.id)?.quantity ?? 0 : 0),
    [cart, product]
  );

  const shop = useMemo(
    () => (product ? shops.find((s) => s.id === product.shopId) : undefined),
    [product, shops]
  );

  const productReviews = useMemo(() => {
    if (!product) return [];
    const direct = reviews.filter(
      (r) => r.status === 'published' && r.productId === product.id
    );
    const shopLevel = reviews.filter(
      (r) => r.status === 'published' && r.productId !== product.id && r.shopId === product.shopId
    );
    return direct.length > 0 ? direct : shopLevel;
  }, [product, reviews]);

  if (!product) return null;

  const savingsPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const handleAdd = async () => {
    await addToCart(product, quantity);
    onClose();
    onAddedToCart();
  };

  const handleBuyNow = async () => {
    await addToCart(product, quantity);
    onClose();
    onBuyNow();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200">
          <div className="text-xs text-slate-500">
            {product.category} / {product.shopName} / <span className="font-mono">{product.sku}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Product Gallery + About this item */}
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <ProductImage
                src={galleryPhotos[activePhotoIndex] || product.imageUrl}
                alt={product.title}
                className="w-full h-full object-cover"
              />
            </div>

            {galleryPhotos.length > 1 && (
              <div
                data-testid="pdp-photo-thumbnails"
                className="mt-3 grid grid-cols-4 gap-2.5"
              >
                {galleryPhotos.map((photo, idx) => (
                  <button
                    key={`${photo.slice(0, 24)}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`View product photo ${idx + 1}`}
                    aria-pressed={activePhotoIndex === idx}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border-2 bg-slate-100 transition-all ${
                      activePhotoIndex === idx
                        ? 'border-amber-500 ring-2 ring-amber-200'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <ProductImage
                      src={photo}
                      alt={`${product.title} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {product.specs.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-200">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  About this item
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  {product.specs.map((spec, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right: Amazon-inspired Buy Box + Customer Reviews */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-medium text-blue-700">Visit {product.shopName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {shop ? `${shop.city}, ${shop.country}` : 'Direct Factory Dispatch'}
              </span>
            </div>

            <h2
              id="pdp-title"
              className="mt-1.5 font-display text-2xl font-bold text-slate-900 leading-tight"
            >
              {product.title}
            </h2>

            <div className="mt-2.5 flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-slate-900">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                {product.shopRatingAvg.toFixed(1)}
              </span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span className="text-blue-700 text-xs font-medium">
                {productReviews.length} product {productReviews.length === 1 ? 'review' : 'reviews'}
              </span>
              <span className="text-slate-300" aria-hidden="true">|</span>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {product.soldCount}+ bought
              </span>
            </div>

            {/* Amazon-style INR Pricing Box */}
            <div className="mt-4 pb-4 border-b border-slate-200 space-y-1">
              <div className="flex items-baseline gap-2.5">
                {savingsPct > 0 && (
                  <span className="font-mono tabular-nums text-xl font-semibold text-rose-600">
                    -{savingsPct}%
                  </span>
                )}
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900">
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
              <div className="pt-1 flex items-center justify-between text-xs">
                <span className="text-slate-500">Inclusive of all taxes</span>
                <span
                  className={`font-semibold ${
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
                    ? `Only ${product.stock} left in stock`
                    : 'In stock'}
                </span>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed">{product.description}</p>

            {/* Quantity & Add to Cart + Buy Now */}
            {inCartQty > 0 && (
              <p className="mt-4 text-xs font-semibold text-blue-700 font-mono tabular-nums">
                Currently {inCartQty} in your cart
              </p>
            )}

            <div className={`${inCartQty > 0 ? 'mt-2' : 'mt-5'} space-y-2.5`}>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-slate-300 rounded-lg bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-l-lg"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-mono tabular-nums font-semibold text-slate-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(product.stock || 1, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-r-lg"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={handleAdd}
                  className="flex-1 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {inCartQty > 0
                    ? `Add ${quantity} More · ${formatCurrency(product.price * quantity)}`
                    : `Add to Cart · ${formatCurrency(product.price * quantity)}`}
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleBuyNow}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-lg transition-colors"
              >
                <Zap className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Buy Now</span>
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-xs text-slate-600 pt-4 border-t border-slate-200">
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {product.price >= FREE_SHIPPING_THRESHOLD
                    ? 'FREE express delivery on this item'
                    : `Free express shipping on orders over ${formatCurrency(FREE_SHIPPING_THRESHOLD)}`}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{shop?.returnPolicyDays ?? 30}-day replacement & buyer protection</span>
              </div>
            </div>

            {/* Customer Reviews (shown only on Product Detail) */}
            <div className="mt-6 pt-5 border-t border-slate-200" data-testid="pdp-reviews-section">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Customer Reviews ({productReviews.length})
                </h3>
                <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-700">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {product.shopRatingAvg.toFixed(1)} out of 5
                </span>
              </div>
              {productReviews.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No written reviews yet for this product.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {productReviews.slice(0, 4).map((review) => (
                    <div
                      key={review.id}
                      className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-900">{review.buyerName}</span>
                        <span className="font-mono tabular-nums text-amber-600">
                          {'★'.repeat(review.rating)} {review.rating}.0 / 5
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        {review.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
