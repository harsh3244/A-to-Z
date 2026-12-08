import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Package, Star, Truck, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatCurrency } from '../utils/commerce';
import type { ActiveView, DisputeReason, Order, OrderStatus } from '../types/marketplace';

interface OrdersViewProps {
  onNavigate: (view: ActiveView) => void;
  onRequireAuth: (tab: 'login' | 'register') => void;
}

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  confirmed: 0,
  packed: 1,
  shipped: 2,
  delivered: 3,
  cancelled: -1,
  disputed: 2,
  refunded: -1,
};

const DISPUTE_REASONS: DisputeReason[] = [
  'Item Damaged',
  'Not As Described',
  'Late Delivery',
  'Wrong Item',
];

export function OrdersView({ onNavigate, onRequireAuth }: OrdersViewProps) {
  const { orders, isAuthenticated, activeUserId, cancelOrder, submitReview, openDispute } =
    useMarketplace();
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');

  const [disputeOrder, setDisputeOrder] = useState<Order | null>(null);
  const [disputeReason, setDisputeReason] = useState<DisputeReason>('Item Damaged');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [disputeError, setDisputeError] = useState('');

  const buyerOrders = useMemo(() => {
    if (!isAuthenticated) return [];
    const mine = orders.filter((o) => o.buyerId === activeUserId);
    if (filter === 'active') {
      return mine.filter((o) =>
        ['confirmed', 'packed', 'shipped', 'disputed'].includes(o.status)
      );
    }
    if (filter === 'completed') {
      return mine.filter((o) => ['delivered', 'cancelled', 'refunded'].includes(o.status));
    }
    return mine;
  }, [orders, isAuthenticated, activeUserId, filter]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    if (reviewComment.trim().length < 5) {
      setReviewError('Please enter a brief review (at least 5 characters).');
      return;
    }
    setReviewError('');
    await submitReview(reviewOrder.id, rating, reviewComment);
    setReviewOrder(null);
    setRating(5);
    setReviewComment('');
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeOrder) return;
    if (disputeDetails.trim().length < 10) {
      setDisputeError('Describe the issue in at least 10 characters so admins can review it.');
      return;
    }
    setDisputeError('');
    await openDispute(disputeOrder.id, disputeReason, disputeDetails);
    setDisputeOrder(null);
    setDisputeDetails('');
  };

  const formatStatusText = (status: OrderStatus) => {
    switch (status) {
      case 'confirmed':
        return 'Order Confirmed';
      case 'packed':
        return 'Packed at Factory';
      case 'shipped':
        return 'In Transit';
      case 'delivered':
        return 'Delivered';
      case 'cancelled':
        return 'Cancelled';
      case 'disputed':
        return 'Under Dispute Review';
      case 'refunded':
        return 'Refunded';
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Package className="w-10 h-10 text-blue-600 mx-auto" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
          Sign in to view and track your orders
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Guest visitors can browse all factory-direct products on A-to-Z. Create a Buyer account or
          sign in to place orders and follow real-time dispatch tracking.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onRequireAuth('register')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Create Buyer Account
          </button>
          <button
            type="button"
            onClick={() => onRequireAuth('login')}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            Buyer Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            My Orders & Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Follow live dispatch milestones directly from manufacturers, rate verified shops, or open
            buyer protection claims.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter orders"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
        >
          {(
            [
              { id: 'all', label: 'All Orders' },
              { id: 'active', label: 'In Progress' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {buyerOrders.length === 0 ? (
        <div className="mt-10 py-16 px-6 text-center border border-slate-200 rounded-xl bg-slate-50">
          <Package className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="mt-3 font-display text-lg font-semibold text-slate-900">No orders yet</p>
          <p className="mt-1 text-sm text-slate-600">
            Place an order from the factory-direct catalog to see real-time shipment progress here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('storefront')}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-6" data-testid="orders-list">
          {buyerOrders.map((order) => {
            const stepIndex = STATUS_INDEX[order.status];
            const isTerminal = order.status === 'cancelled' || order.status === 'refunded';

            return (
              <article
                key={order.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-slate-600">
                    <span>
                      Order{' '}
                      <strong className="font-mono text-slate-900">{order.orderNumber}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Seller <strong className="text-slate-900">{order.shopName}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Placed {new Date(order.createdAt).toLocaleDateString()}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700">
                      Tracking {order.trackingCode}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-medium text-slate-900">
                      {formatStatusText(order.status)}
                    </span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{order.itemsSummary}</p>
                      <p className="mt-1 text-xs text-slate-600">
                        Deliver to {order.buyerName} · {order.shippingAddress} · Payment:{' '}
                        <span className="uppercase font-mono">{order.paymentMethod}</span> (
                        {order.paymentStatus.replace('_', ' ')})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {order.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => cancelOrder(order.id)}
                          className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                        >
                          Cancel Order
                        </button>
                      )}

                      {order.status === 'delivered' && !order.hasReviewed && (
                        <button
                          type="button"
                          onClick={() => setReviewOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                        >
                          <Star className="w-3.5 h-3.5" aria-hidden="true" />
                          Rate Seller
                        </button>
                      )}

                      {order.hasReviewed && (
                        <span className="text-xs font-medium text-emerald-700">
                          Seller Rated
                        </span>
                      )}

                      {['shipped', 'delivered'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => setDisputeOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:border-red-300 hover:text-red-700 rounded-lg whitespace-nowrap shrink-0"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          Report Issue
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Fulfillment Timeline */}
                  {!isTerminal && (
                    <div className="mt-6 pt-5 border-t border-slate-100">
                      <ol className="grid grid-cols-4 gap-2 sm:gap-4">
                        {STEPS.map((step, idx) => {
                          const completed = idx <= stepIndex;
                          const current = idx === stepIndex;
                          return (
                            <li key={step.key} className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-mono shrink-0 ${
                                    completed
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-100 text-slate-400 border border-slate-200'
                                  }`}
                                >
                                  {completed ? <Check className="w-3 h-3" /> : idx + 1}
                                </span>
                                <span
                                  className={`h-0.5 flex-1 ${
                                    idx < stepIndex ? 'bg-blue-600' : 'bg-slate-200'
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-xs ${
                                  current
                                    ? 'font-semibold text-slate-900'
                                    : completed
                                    ? 'text-slate-700'
                                    : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                      {order.status === 'disputed' && (
                        <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 inline-flex items-center gap-2">
                          <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Escrow payout paused while platform administrators adjudicate your claim.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rate Seller Modal */}
      {reviewOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="review-modal-title" className="font-display text-lg font-bold text-slate-900">
                Rate {reviewOrder.shopName}
              </h2>
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                aria-label="Close rating dialog"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Verified order {reviewOrder.orderNumber} · {reviewOrder.itemsSummary}
            </p>

            <form onSubmit={handleSubmitReview} className="mt-5 space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-700">Star Rating</span>
                <div className="mt-2 flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      aria-label={`Rate ${value} out of 5 stars`}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                        rating === value
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {value} ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="review-comment" className="block text-xs font-medium text-slate-700">
                  Product & Manufacturer Feedback
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share build quality, packaging, and direct dispatch speed..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {reviewError && <p className="mt-1 text-xs text-red-600">{reviewError}</p>}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewOrder(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Publish Rating
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Open Dispute Modal */}
      {disputeOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dispute-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="dispute-modal-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                Open Buyer Protection Dispute
              </h2>
              <button
                type="button"
                onClick={() => setDisputeOrder(null)}
                aria-label="Close dispute dialog"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Order {disputeOrder.orderNumber} · {formatCurrency(disputeOrder.totalAmount)} held in
              escrow
            </p>

            <form onSubmit={handleSubmitDispute} className="mt-5 space-y-4">
              <div>
                <label htmlFor="dispute-reason" className="block text-xs font-medium text-slate-700">
                  Issue Category
                </label>
                <select
                  id="dispute-reason"
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value as DisputeReason)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  {DISPUTE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="dispute-details"
                  className="block text-xs font-medium text-slate-700"
                >
                  Describe What Happened
                </label>
                <textarea
                  id="dispute-details"
                  rows={4}
                  value={disputeDetails}
                  onChange={(e) => setDisputeDetails(e.target.value)}
                  placeholder="Include packaging condition, missing items, or delivery notes..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {disputeError && <p className="mt-1 text-xs text-red-600">{disputeError}</p>}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDisputeOrder(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                >
                  Submit Dispute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
