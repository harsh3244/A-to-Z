import { CheckCircle2, ShoppingBag, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatCurrency } from '../utils/commerce';
import { ProductImage } from './ProductImage';

interface CartToastProps {
  onOpenCart: () => void;
}

export function CartToast({ onOpenCart }: CartToastProps) {
  const { cartToast, dismissCartToast } = useMarketplace();

  if (!cartToast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="cart-toast"
      className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg shadow-slate-900/10 p-3.5 flex items-center gap-3"
    >
      <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
        <ProductImage
          src={cartToast.imageUrl}
          alt={cartToast.title}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {cartToast.quantityInCart > 1
              ? `Added · ${cartToast.quantityInCart} in cart`
              : 'Added to cart'}
          </span>
        </div>
        <p className="mt-0.5 text-xs font-medium text-slate-900 truncate">
          {cartToast.title}
        </p>
        <p className="text-[11px] font-mono tabular-nums text-slate-500">
          {formatCurrency(cartToast.unitPrice * cartToast.quantityInCart)}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            dismissCartToast();
            onOpenCart();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg transition-colors whitespace-nowrap"
        >
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
          <span>View Cart</span>
        </button>
        <button
          type="button"
          onClick={dismissCartToast}
          aria-label="Close cart notification"
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
