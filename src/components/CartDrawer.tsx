import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  LogIn,
  Minus,
  Plus,
  Smartphone,
  Trash2,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  calculateCartTotals,
  formatCurrency,
  validateCheckoutForm,
  type CheckoutFormInput,
} from '../utils/commerce';
import type { Order, PaymentMethod } from '../types/marketplace';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onOrderComplete: () => void;
  onRequireAuth: (tab: 'login' | 'register') => void;
}

export function CartDrawer({
  open,
  onClose,
  onOrderComplete,
  onRequireAuth,
}: CartDrawerProps) {
  const {
    cart,
    isAuthenticated,
    userProfile,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
  } = useMarketplace();
  const totals = calculateCartTotals(cart);

  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [submitting, setSubmitting] = useState(false);
  const [placedOrders, setPlacedOrders] = useState<Order[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState<CheckoutFormInput>({
    fullName: userProfile?.displayName || '',
    phone: userProfile?.phone || '',
    address: userProfile?.defaultAddress || '',
    city: '',
    postalCode: '',
    paymentMethod: 'card',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
    upiId: '',
  });

  useEffect(() => {
    if (!userProfile) return;
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || userProfile.displayName || '',
      phone: prev.phone || userProfile.phone || '',
      address: prev.address || userProfile.defaultAddress || '',
    }));
  }, [userProfile]);

  useEffect(() => {
    if (!isAuthenticated && step === 'checkout') {
      setStep('cart');
    }
  }, [isAuthenticated, step]);

  if (!open) return null;

  const handleClose = () => {
    setStep('cart');
    setErrors({});
    onClose();
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const created = await placeOrder(form);
      setPlacedOrders(created);
      setStep('receipt');
    } finally {
      setSubmitting(false);
    }
  };

  const paymentOptions: Array<{
    id: PaymentMethod;
    label: string;
    detail: string;
    icon: typeof CreditCard;
  }> = [
    { id: 'card', label: 'Card', detail: 'Visa, Mastercard, Amex', icon: CreditCard },
    { id: 'upi', label: 'Instant UPI', detail: 'Zero-fee bank transfer', icon: Smartphone },
    { id: 'cod', label: 'Cash on Delivery', detail: 'Pay at doorstep', icon: Truck },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {step === 'cart' && `Shopping Bag (${totals.itemCount})`}
              {step === 'checkout' && 'Secure Checkout Gateway'}
              {step === 'receipt' && 'Order Confirmed'}
            </h2>
            {step === 'checkout' && (
              <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                Escrow-protected payment · Released on verified dispatch
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'cart' && (
            <>
              {cart.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-display text-base font-semibold text-slate-900">
                    Your bag is currently empty
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Add factory-direct items from the catalog to check shipping and proceed to
                    checkout.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {totals.freeShippingRemaining > 0 ? (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                      Add{' '}
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(totals.freeShippingRemaining)}
                      </span>{' '}
                      more for complimentary express factory shipping.
                    </p>
                  ) : (
                    <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
                      Your order qualifies for free express direct shipping.
                    </p>
                  )}

                  <ul className="divide-y divide-slate-200">
                    {cart.map((item) => (
                      <li key={item.productId} className="py-4 flex gap-4">
                        <div className="w-20 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                          <ProductImage src={item.imageUrl} alt={item.title} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-slate-500 truncate">{item.shopName}</p>
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {item.title}
                          </p>
                          <p className="mt-1 font-mono tabular-nums text-sm text-slate-800">
                            {formatCurrency(item.unitPrice)}
                          </p>

                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center border border-slate-200 rounded-md">
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQuantity(item.productId, item.quantity - 1)
                                }
                                aria-label={`Decrease quantity for ${item.title}`}
                                className="p-1.5 text-slate-600 hover:text-slate-900"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-mono tabular-nums font-medium">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateCartQuantity(item.productId, item.quantity + 1)
                                }
                                aria-label={`Increase quantity for ${item.title}`}
                                className="p-1.5 text-slate-600 hover:text-slate-900"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(item.productId)}
                              aria-label={`Remove ${item.title}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-5" noValidate>
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  1. Delivery Details
                </h3>
                <div className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Recipient Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Alex Morgan"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-xs text-red-600">{errors.fullName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Phone Number
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+1 415 555 0199"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Street Address
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="410 Townsend St, Suite 300"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {errors.address && (
                      <p className="mt-1 text-xs text-red-600">{errors.address}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="checkout-city"
                        className="block text-xs font-medium text-slate-700"
                      >
                        City
                      </label>
                      <input
                        id="checkout-city"
                        type="text"
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        placeholder="San Francisco"
                        className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city}</p>}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-postal"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Postal Code
                      </label>
                      <input
                        id="checkout-postal"
                        type="text"
                        value={form.postalCode}
                        onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                        placeholder="94107"
                        className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {errors.postalCode && (
                        <p className="mt-1 text-xs text-red-600">{errors.postalCode}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  2. Payment Method
                </h3>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {paymentOptions.map((option) => {
                    const Icon = option.icon;
                    const selected = form.paymentMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setForm({ ...form, paymentMethod: option.id })}
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          selected
                            ? 'border-blue-600 bg-blue-50/60 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-blue-600" aria-hidden="true" />
                        <p className="mt-1.5 text-xs font-semibold text-slate-900">
                          {option.label}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{option.detail}</p>
                      </button>
                    );
                  })}
                </div>

                {form.paymentMethod === 'card' && (
                  <div className="mt-4 space-y-3">
                    <div>
                      <label
                        htmlFor="checkout-card"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Card Number
                      </label>
                      <input
                        id="checkout-card"
                        type="text"
                        inputMode="numeric"
                        value={form.cardNumber}
                        onChange={(e) => setForm({ ...form, cardNumber: e.target.value })}
                        placeholder="4242 4242 4242 4242"
                        className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {errors.cardNumber && (
                        <p className="mt-1 text-xs text-red-600">{errors.cardNumber}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="checkout-expiry"
                          className="block text-xs font-medium text-slate-700"
                        >
                          Expiry (MM/YY)
                        </label>
                        <input
                          id="checkout-expiry"
                          type="text"
                          value={form.cardExpiry}
                          onChange={(e) => setForm({ ...form, cardExpiry: e.target.value })}
                          placeholder="08/29"
                          className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                        {errors.cardExpiry && (
                          <p className="mt-1 text-xs text-red-600">{errors.cardExpiry}</p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="checkout-cvc"
                          className="block text-xs font-medium text-slate-700"
                        >
                          CVC
                        </label>
                        <input
                          id="checkout-cvc"
                          type="text"
                          inputMode="numeric"
                          value={form.cardCvc}
                          onChange={(e) => setForm({ ...form, cardCvc: e.target.value })}
                          placeholder="424"
                          className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                        {errors.cardCvc && (
                          <p className="mt-1 text-xs text-red-600">{errors.cardCvc}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {form.paymentMethod === 'upi' && (
                  <div className="mt-4">
                    <label
                      htmlFor="checkout-upi"
                      className="block text-xs font-medium text-slate-700"
                    >
                      UPI Virtual Payment Address
                    </label>
                    <input
                      id="checkout-upi"
                      type="text"
                      value={form.upiId}
                      onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                      placeholder="alex.morgan@okaxis"
                      className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {errors.upiId && <p className="mt-1 text-xs text-red-600">{errors.upiId}</p>}
                  </div>
                )}

                {form.paymentMethod === 'cod' && (
                  <p className="mt-4 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    Pay <span className="font-mono font-semibold">{formatCurrency(totals.totalAmount)}</span> in
                    cash or card at delivery. Carrier verification code will be sent to your phone.
                  </p>
                )}
              </div>
            </form>
          )}

          {step === 'receipt' && (
            <div className="py-6 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Order Confirmed — Preparing Direct Shipment
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Your payment is protected by A-to-Z escrow. Track fulfillment live from your
                    Orders dashboard.
                  </p>
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-4">
                {placedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">
                        {ord.orderNumber}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(ord.totalAmount)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{ord.shopName}</p>
                    <p className="text-xs text-slate-700">{ord.itemsSummary}</p>
                    <p className="text-xs font-mono text-slate-500">
                      Tracking: {ord.trackingCode}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70">
          {step === 'cart' && cart.length > 0 && (
            <div className="space-y-3">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Factory Direct Shipping</span>
                  <span className="font-mono tabular-nums">
                    {totals.shippingFee === 0 ? 'Free' : formatCurrency(totals.shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(totals.totalAmount)}
                  </span>
                </div>
              </div>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg transition-colors"
                >
                  Proceed to Checkout
                </button>
              ) : (
                <div
                  data-testid="guest-checkout-gate"
                  className="p-3.5 bg-white border border-slate-200 rounded-lg space-y-2.5"
                >
                  <p className="text-xs font-medium text-slate-800">
                    Sign in or create a Buyer account (Email & Password or Google) to place your
                    order on A-to-Z. Your cart items will stay saved.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onRequireAuth('login');
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-500 rounded-lg transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Sign In (Email or Google)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onRequireAuth('register');
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Create Buyer Account</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'checkout' && (
            <div className="space-y-3">
              <div className="flex justify-between text-sm font-semibold text-slate-900">
                <span>Amount Due</span>
                <span className="font-mono tabular-nums">{formatCurrency(totals.totalAmount)}</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors"
                >
                  {submitting
                    ? 'Authorizing Payment...'
                    : `Pay & Confirm · ${formatCurrency(totals.totalAmount)}`}
                </button>
              </div>
            </div>
          )}

          {step === 'receipt' && (
            <button
              type="button"
              onClick={() => {
                handleClose();
                onOrderComplete();
              }}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              Track My Orders
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
