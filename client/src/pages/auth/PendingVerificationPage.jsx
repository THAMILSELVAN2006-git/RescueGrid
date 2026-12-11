import { Clock, LogOut, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import DisclaimerBanner from '../../components/DisclaimerBanner';

export default function PendingVerificationPage() {
  const { user, refreshUser, logout } = useAuth();
  const isRejected = user?.verificationStatus === 'REJECTED';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <DisclaimerBanner />
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 text-center">
          <div
            className={`w-12 h-12 rounded-full mx-auto flex items-center justify-center ${
              isRejected
                ? 'bg-red-50 text-red-600'
                : 'bg-amber-50 text-amber-600'
            }`}
          >
            {isRejected ? (
              <XCircle className="w-6 h-6" />
            ) : (
              <Clock className="w-6 h-6" />
            )}
          </div>

          <div className="space-y-1">
            <StatusBadge status={user?.verificationStatus || 'PENDING'} />
            <h1 className="text-lg font-bold text-slate-900 pt-1">
              {isRejected
                ? 'Verification Rejected'
                : 'Account Pending Admin Verification'}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isRejected
                ? 'Your organization onboarding request was rejected by an administrator. Operational data remains restricted.'
                : 'Your organization account has been submitted and is awaiting verification by a RescueGrid Administrator. Operational access unlocks immediately upon approval.'}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left text-xs space-y-1">
            <p>
              <span className="text-slate-500">Account:</span>{' '}
              <strong className="text-slate-900">{user?.name}</strong>
            </p>
            <p>
              <span className="text-slate-500">Email:</span>{' '}
              <span className="text-slate-800">{user?.email}</span>
            </p>
            <p>
              <span className="text-slate-500">Role:</span>{' '}
              <span className="text-slate-800">{user?.role}</span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={refreshUser}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Check Status
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
