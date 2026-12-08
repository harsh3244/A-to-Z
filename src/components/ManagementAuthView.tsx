import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import { useMarketplace, type ManagementLoginResult } from '../context/MarketplaceContext';
import {
  validateManagementRequestForm,
  type ManagementRequestFormInput,
} from '../utils/commerce';
import type { ActiveView, ManagementRoleTitle } from '../types/marketplace';

interface ManagementAuthViewProps {
  onNavigate: (view: ActiveView) => void;
}

const MANAGEMENT_ROLES: ManagementRoleTitle[] = [
  'Operations Manager',
  'Dispute Adjudicator',
  'Payout Auditor',
  'Catalog Moderator',
];

export function ManagementAuthView({ onNavigate }: ManagementAuthViewProps) {
  const {
    isAuthenticated,
    isAdmin,
    userProfile,
    signInWithGoogle,
    loginPreviewAccount,
    loginManagementSystem,
    submitManagementRequest,
    signOutUser,
  } = useMarketplace();

  const [tab, setTab] = useState<'login' | 'request'>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginStatus, setLoginStatus] = useState<ManagementLoginResult | null>(null);

  const [reqForm, setReqForm] = useState<ManagementRequestFormInput>({
    fullName: '',
    mobileNo: '',
    email: '',
    requestedRole: 'Operations Manager',
    note: '',
  });
  const [reqErrors, setReqErrors] = useState<Record<string, string>>({});
  const [submittedRequestName, setSubmittedRequestName] = useState<string | null>(null);

  if (isAuthenticated && isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-blue-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          System Management Access Verified
        </h1>
        <p className="text-sm text-slate-600">
          Signed in as <strong className="text-slate-900">{userProfile?.displayName}</strong> (
          {userProfile?.email}).
        </p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Open Management Console
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (isAuthenticated && userProfile && !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <KeyRound className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Restricted Management & Admin Portal
        </h1>
        <p className="text-sm text-slate-600">
          You are currently signed in as <strong className="text-slate-900">{userProfile.displayName}</strong>{' '}
          ({userProfile.role}). Sign out first to log into the A-to-Z Management System or submit an
          access request.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => signOutUser()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign Out & Continue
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

  const handleSystemLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim()) {
      setLoginStatus({ status: 'not_found' });
      return;
    }
    const result = loginManagementSystem(loginIdentifier);
    setLoginStatus(result);
    if (result.status === 'approved') {
      onNavigate('admin');
    }
  };

  const handleRequestSubmit = async (useGoogle: boolean) => {
    const errs = validateManagementRequestForm(reqForm);
    if (Object.keys(errs).length > 0) {
      setReqErrors(errs);
      return;
    }
    setReqErrors({});
    const created = await submitManagementRequest(reqForm, useGoogle);
    if (created) {
      setSubmittedRequestName(created.fullName);
      setLoginIdentifier(created.email);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-medium text-blue-700">A-to-Z System Management</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
              Admin & Management User Access Portal
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Only the Platform Admin and Admin-approved Management Users can access system
              operations, dispute resolution, shop governance, and payout disbursements.
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-200 text-xs text-slate-600">
            <p className="font-semibold text-slate-900 text-sm">How Management Access Works</p>
            <ol className="space-y-2 list-decimal list-inside leading-relaxed">
              <li>Click <strong>Login to System</strong> using your registered email or mobile number.</li>
              <li>
                If you do not have an approved management account yet, submit a{' '}
                <strong>Management Account Request</strong> with your Name, Mobile No., and Role.
              </li>
              <li>
                The Platform Admin (<span className="font-mono text-slate-800">{BOOTSTRAPPED_ADMIN_EMAIL}</span>)
                reviews and accepts your request inside the Admin Console.
              </li>
              <li>Once accepted, you are verified as a Management User and can sign in directly.</li>
            </ol>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div
            role="tablist"
            aria-label="Management portal mode"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              data-testid="mgmt-login-tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setSubmittedRequestName(null);
              }}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Login to System
            </button>
            <button
              type="button"
              role="tab"
              data-testid="mgmt-request-tab"
              aria-selected={tab === 'request'}
              onClick={() => setTab('request')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === 'request'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Request Management Account
            </button>
          </div>

          {tab === 'login' ? (
            <div className="mt-6 space-y-6">
              <form onSubmit={handleSystemLogin} className="space-y-4" noValidate>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Management User Login
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Enter your approved Management email or mobile number to enter the system.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="mgmt-login-identifier"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Email Address or Mobile No.
                  </label>
                  <input
                    id="mgmt-login-identifier"
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => {
                      setLoginIdentifier(e.target.value);
                      setLoginStatus(null);
                    }}
                    placeholder="name@atoz-team.local or +91 98201 44510"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  data-testid="mgmt-login-submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg transition-colors"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  Login to System
                </button>

                {loginStatus?.status === 'not_found' && (
                  <div
                    data-testid="mgmt-not-found-alert"
                    className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-amber-900">
                      No valid Management User account found.
                    </p>
                    <p className="text-xs text-amber-800">
                      New management staff must submit an account request so the Admin can verify
                      and approve system access.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (loginIdentifier.includes('@')) {
                          setReqForm((prev) => ({ ...prev, email: loginIdentifier.trim() }));
                        } else if (loginIdentifier.trim()) {
                          setReqForm((prev) => ({ ...prev, mobileNo: loginIdentifier.trim() }));
                        }
                        setTab('request');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Create Management Account Request
                    </button>
                  </div>
                )}

                {loginStatus?.status === 'pending' && (
                  <div
                    data-testid="mgmt-pending-alert"
                    className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-3"
                  >
                    <Clock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-xs text-blue-900 space-y-1">
                      <p className="font-semibold">
                        Request Pending Admin Approval ({loginStatus.request.fullName})
                      </p>
                      <p>
                        Role requested: <strong>{loginStatus.request.requestedRole}</strong>. Once{' '}
                        <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span> approves your
                        request, click Login to System again to enter.
                      </p>
                    </div>
                  </div>
                )}

                {loginStatus?.status === 'rejected' && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900">
                    Your management access request for {loginStatus.request.fullName} was declined
                    by the Platform Admin.
                  </div>
                )}
              </form>

              <div className="pt-5 border-t border-slate-200 space-y-3">
                <p className="text-xs font-semibold text-slate-900">
                  Platform Admin Login ({BOOTSTRAPPED_ADMIN_EMAIL})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await signInWithGoogle('management');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    Google Sign-In (Admin / Staff)
                  </button>
                  <button
                    type="button"
                    data-testid="admin-preview-login"
                    onClick={() => {
                      loginPreviewAccount('admin');
                      onNavigate('admin');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    Admin Session Sign-In
                  </button>
                </div>
              </div>
            </div>
          ) : submittedRequestName ? (
            <div
              data-testid="mgmt-request-submitted"
              className="mt-6 p-6 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-display text-base font-bold text-emerald-950">
                    Management Account Request Sent
                  </h2>
                  <p className="mt-1 text-xs text-emerald-900 leading-relaxed">
                    Your request for <strong>{submittedRequestName}</strong> is now pending approval
                    by Admin <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>. Once
                    accepted, return to <strong>Login to System</strong> to enter the Management
                    Console.
                  </p>
                </div>
              </div>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRequestName(null);
                    setTab('login');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg"
                >
                  Return to Login to System
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRequestSubmit(false);
              }}
              className="mt-6 space-y-4"
              noValidate
            >
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Request Management Account
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Complete these details to request system access. The Platform Admin will review
                  and approve your account.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="mgmt-full-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="mgmt-full-name"
                    type="text"
                    value={reqForm.fullName}
                    onChange={(e) => setReqForm({ ...reqForm, fullName: e.target.value })}
                    placeholder="Rohan Deshmukh"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {reqErrors.fullName && (
                    <p className="mt-1 text-xs text-red-600">{reqErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="mgmt-mobile-no"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Mobile No.
                  </label>
                  <input
                    id="mgmt-mobile-no"
                    type="tel"
                    value={reqForm.mobileNo}
                    onChange={(e) => setReqForm({ ...reqForm, mobileNo: e.target.value })}
                    placeholder="+91 98201 44510"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {reqErrors.mobileNo && (
                    <p className="mt-1 text-xs text-red-600">{reqErrors.mobileNo}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="mgmt-email"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Work Email
                  </label>
                  <input
                    id="mgmt-email"
                    type="email"
                    value={reqForm.email}
                    onChange={(e) => setReqForm({ ...reqForm, email: e.target.value })}
                    placeholder="rohan.ops@atoz-team.local"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {reqErrors.email && (
                    <p className="mt-1 text-xs text-red-600">{reqErrors.email}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="mgmt-role"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Management Role
                  </label>
                  <select
                    id="mgmt-role"
                    value={reqForm.requestedRole}
                    onChange={(e) =>
                      setReqForm({
                        ...reqForm,
                        requestedRole: e.target.value as ManagementRoleTitle,
                      })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {MANAGEMENT_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="mgmt-note" className="block text-xs font-medium text-slate-700">
                    Department / Reason for Access (Optional)
                  </label>
                  <textarea
                    id="mgmt-note"
                    rows={2}
                    value={reqForm.note}
                    onChange={(e) => setReqForm({ ...reqForm, note: e.target.value })}
                    placeholder="Overseeing daily order disputes and seller payout reviews..."
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {reqErrors.note && <p className="mt-1 text-xs text-red-600">{reqErrors.note}</p>}
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Submit Request for Admin Approval
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestSubmit(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  Verify Google & Submit
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
