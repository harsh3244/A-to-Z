import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import { useMarketplace } from '../context/MarketplaceContext';
import { computeAdminMetrics, formatCurrency } from '../utils/commerce';
import type { ActiveView, Dispute } from '../types/marketplace';

interface AdminConsoleViewProps {
  onNavigate?: (view: ActiveView) => void;
}

type AdminTab = 'management' | 'disputes' | 'payouts' | 'shops' | 'activity';

export function AdminConsoleView({ onNavigate }: AdminConsoleViewProps) {
  const {
    isAuthenticated,
    isAdmin,
    isSuperAdmin,
    userProfile,
    orders,
    shops,
    disputes,
    payouts,
    managementRequests,
    resolveDispute,
    updatePayoutStatus,
    createSettlementPayout,
    toggleShopStatus,
    reviewManagementRequest,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<AdminTab>(isSuperAdmin ? 'management' : 'disputes');
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [selectedShopForPayout, setSelectedShopForPayout] = useState<string>(shops[0]?.id || '');

  const metrics = useMemo(
    () => computeAdminMetrics(orders, shops, disputes, payouts),
    [orders, shops, disputes, payouts]
  );

  const pendingMgmtRequests = useMemo(
    () => managementRequests.filter((r) => r.status === 'pending'),
    [managementRequests]
  );

  const approvedMgmtUsers = useMemo(
    () => managementRequests.filter((r) => r.status === 'approved'),
    [managementRequests]
  );

  if (!isAdmin) {
    return (
      <div
        className="max-w-2xl mx-auto px-4 py-16 text-center"
        data-testid="admin-access-denied"
      >
        <ShieldAlert className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
          System Management Access Restricted
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          The A-to-Z System Management Console is restricted to the Platform Admin (
          <span className="font-mono text-slate-800">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) and
          Admin-approved Management Users. Guests, Buyers, and Sellers cannot access this area.
        </p>
        {onNavigate && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('storefront')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Back to Marketplace
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigate('management_auth')}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
              >
                Management / Admin Login
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const handleResolve = async (
    dispute: Dispute,
    outcome: 'resolved_refund' | 'resolved_release'
  ) => {
    const note =
      resolutionNotes[dispute.id]?.trim() ||
      (outcome === 'resolved_refund'
        ? 'Verified buyer claim; full escrow refund issued.'
        : 'Verified manufacturer dispatch record; escrow released to seller.');
    await resolveDispute(dispute.id, outcome, note);
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof AlertCircle; count?: number }> = [
    {
      id: 'management',
      label: 'Management Access',
      icon: UserCheck,
      count: pendingMgmtRequests.length,
    },
    { id: 'disputes', label: 'Dispute Resolution', icon: AlertCircle, count: metrics.openDisputes },
    { id: 'payouts', label: 'Seller Payouts', icon: Banknote },
    { id: 'shops', label: 'Verified Shops', icon: Building2 },
    { id: 'activity', label: 'Platform Activity', icon: Activity },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">A-to-Z System Management / Platform Oversight</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
            A-to-Z System Management Console
          </h1>
        </div>
        <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 inline-flex items-center gap-2 self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>
            {isSuperAdmin
              ? `Platform Admin · ${BOOTSTRAPPED_ADMIN_EMAIL}`
              : `Management User · ${userProfile?.displayName || 'Authorized Staff'}${
                  userProfile?.managementRoleTitle ? ` (${userProfile.managementRoleTitle})` : ''
                }`}
          </span>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Gross Merchandise Volume</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-slate-900">
            {formatCurrency(metrics.gmv)}
          </p>
        </div>
        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Platform Revenue (4%)</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-slate-900">
            {formatCurrency(metrics.platformRevenue)}
          </p>
        </div>
        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Active Shops</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-slate-900">
            {metrics.activeShops} / {shops.length}
          </p>
        </div>
        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Open Disputes</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-red-700">
            {metrics.openDisputes}
          </p>
        </div>
        <div className="p-5 bg-white border border-slate-200 rounded-xl col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">Pending Payouts</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-bold text-blue-700">
            {formatCurrency(metrics.pendingPayoutsTotal)}
          </p>
        </div>
      </div>

      {/* Admin Section Switcher */}
      <div
        role="tablist"
        aria-label="Admin console sections"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-red-700 font-semibold">
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 0: Management Access Requests & Team */}
      {activeTab === 'management' && (
        <div className="space-y-6" data-testid="admin-mgmt-requests">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Management User Access Requests ({managementRequests.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isSuperAdmin
                    ? `Review incoming staff requests. Accepting a request identifies the user as an approved Management User.`
                    : `Only the Platform Admin (${BOOTSTRAPPED_ADMIN_EMAIL}) can approve or decline Management User requests.`}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">
                Pending: {pendingMgmtRequests.length}
              </span>
            </div>

            {managementRequests.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No management account requests submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {managementRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="text-sm font-semibold text-slate-900">{req.fullName}</p>
                        <span className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded px-2 py-0.5">
                          {req.requestedRole}
                        </span>
                        <span
                          className={`text-xs font-semibold capitalize ${
                            req.status === 'approved'
                              ? 'text-emerald-700'
                              : req.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 font-mono">
                        {req.email} · {req.mobileNo}
                      </p>
                      {req.note && (
                        <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                          {req.note}
                        </p>
                      )}
                      {req.reviewedBy && (
                        <p className="text-[11px] text-slate-500">
                          Reviewed by <span className="font-mono">{req.reviewedBy}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isSuperAdmin && req.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => reviewManagementRequest(req.id, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Accept & Grant Access
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewManagementRequest(req.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:border-red-300 hover:text-red-700 rounded-lg whitespace-nowrap shrink-0"
                          >
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            Decline
                          </button>
                        </>
                      )}

                      {req.status === 'approved' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Verified Management User
                        </span>
                      )}

                      {req.status === 'rejected' && isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => reviewManagementRequest(req.id, 'approved')}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                        >
                          Approve Anyway
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Authorized Roster */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Authorized Management Team ({approvedMgmtUsers.length + 1})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Email</th>
                    <th className="px-5 py-3 font-medium">Mobile</th>
                    <th className="px-5 py-3 font-medium">Access Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      Harshvardhan (Platform Admin)
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">Super Administrator</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                      {BOOTSTRAPPED_ADMIN_EMAIL}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500">Primary Admin</td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-emerald-700">
                      Full Admin & Approver
                    </td>
                  </tr>
                  {approvedMgmtUsers.map((member) => (
                    <tr key={member.id}>
                      <td className="px-5 py-3.5 font-medium text-slate-900">{member.fullName}</td>
                      <td className="px-5 py-3.5 text-slate-700">{member.requestedRole}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                        {member.email}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                        {member.mobileNo}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-blue-700">
                        Approved Management User
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 1: Disputes */}
      {activeTab === 'disputes' && (
        <div className="space-y-4" data-testid="admin-disputes-list">
          {disputes.length === 0 ? (
            <div className="p-10 text-center bg-white border border-slate-200 rounded-xl">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
              <p className="mt-2 text-sm font-semibold text-slate-900">No disputes on record</p>
            </div>
          ) : (
            disputes.map((dispute) => {
              const resolved =
                dispute.status === 'resolved_refund' || dispute.status === 'resolved_release';
              return (
                <article
                  key={dispute.id}
                  className="bg-white border border-slate-200 rounded-xl p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                      <span className="font-mono font-semibold text-slate-900">
                        {dispute.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{dispute.shopName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-900">{dispute.reason}</span>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                        {formatCurrency(dispute.amount)}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          resolved ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {dispute.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-sm text-slate-700 leading-relaxed">{dispute.details}</p>

                  {resolved ? (
                    <p className="mt-4 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                      <strong className="text-slate-900">Resolution:</strong>{' '}
                      {dispute.resolutionNote}
                    </p>
                  ) : (
                    <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <label htmlFor={`note-${dispute.id}`} className="sr-only">
                        Resolution note for {dispute.orderNumber}
                      </label>
                      <input
                        id={`note-${dispute.id}`}
                        type="text"
                        value={resolutionNotes[dispute.id] || ''}
                        onChange={(e) =>
                          setResolutionNotes((prev) => ({
                            ...prev,
                            [dispute.id]: e.target.value,
                          }))
                        }
                        placeholder="Add adjudication note for audit log..."
                        className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => handleResolve(dispute, 'resolved_refund')}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg whitespace-nowrap shrink-0"
                      >
                        Refund Buyer
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(dispute, 'resolved_release')}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg whitespace-nowrap shrink-0"
                      >
                        Release to Seller
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Seller Payouts */}
      {activeTab === 'payouts' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Seller Settlement Ledger
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Approve pending disbursements or schedule a new batch for a verified manufacturer.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="payout-shop-select" className="sr-only">
                Select shop for new payout batch
              </label>
              <select
                id="payout-shop-select"
                value={selectedShopForPayout || shops[0]?.id || ''}
                onChange={(e) => setSelectedShopForPayout(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800"
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => createSettlementPayout(selectedShopForPayout || shops[0]?.id || '')}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
              >
                Schedule Settlement
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left" data-testid="admin-payouts-table">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Shop</th>
                  <th className="px-5 py-3 font-medium text-right">Orders</th>
                  <th className="px-5 py-3 font-medium text-right">Platform Fee</th>
                  <th className="px-5 py-3 font-medium text-right">Net Disbursement</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {payouts.map((payout) => (
                  <tr key={payout.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-900">
                      {payout.referenceCode}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{payout.shopName}</td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-right">
                      {payout.orderCount}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-right text-slate-600">
                      {formatCurrency(payout.platformFee)}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-right font-semibold text-slate-900">
                      {formatCurrency(payout.netAmount)}
                    </td>
                    <td className="px-5 py-3.5 capitalize text-xs font-medium text-slate-700">
                      {payout.status}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {payout.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(payout.id, 'paid')}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap shrink-0"
                          >
                            Approve & Pay
                          </button>
                        )}
                        {payout.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(payout.id, 'held')}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                          >
                            Hold
                          </button>
                        )}
                        {payout.status === 'paid' && (
                          <span className="text-xs text-emerald-700 font-medium">Disbursed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Verified Shops */}
      {activeTab === 'shops' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Manufacturer & Seller Registry ({shops.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Shop Name</th>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-5 py-3 font-medium">Facility Location</th>
                  <th className="px-5 py-3 font-medium text-right">Rating</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {shops.map((shop) => (
                  <tr key={shop.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{shop.name}</td>
                    <td className="px-5 py-3.5 text-slate-600">{shop.sellerType}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {shop.city}, {shop.country}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-right">
                      {shop.ratingAvg.toFixed(1)} ({shop.ratingCount})
                    </td>
                    <td className="px-5 py-3.5 capitalize text-xs font-medium text-slate-700">
                      {shop.status}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleShopStatus(shop.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                      >
                        {shop.status === 'active' ? 'Suspend Shop' : 'Reinstate Shop'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Platform Activity */}
      {activeTab === 'activity' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Platform Order Ledger ({orders.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-medium">Order</th>
                  <th className="px-5 py-3 font-medium">Buyer</th>
                  <th className="px-5 py-3 font-medium">Manufacturer</th>
                  <th className="px-5 py-3 font-medium">Payment</th>
                  <th className="px-5 py-3 font-medium text-right">Total</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                      {order.orderNumber}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{order.buyerName}</td>
                    <td className="px-5 py-3.5 text-slate-700">{order.shopName}</td>
                    <td className="px-5 py-3.5 font-mono text-xs uppercase text-slate-600">
                      {order.paymentMethod} · {order.paymentStatus.replace('_', ' ')}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-right font-semibold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5 capitalize text-xs font-medium text-slate-700">
                      {order.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
