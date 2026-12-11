import { ShieldCheck, UserCircle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS, formatDateTime } from '../../utils/constants';

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Account Profile</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Your verified RescueGrid identity and linked organization details.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center">
                <UserCircle className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
                <p className="text-xs text-slate-500">
                  {ROLE_LABELS[user?.role] || user?.role}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={user?.verificationStatus} />
              <StatusBadge status={user?.isActive ? 'ACTIVE' : 'INACTIVE'} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-500">Email</p>
              <p className="font-semibold text-slate-900 mt-0.5">{user?.email}</p>
            </div>
            <div>
              <p className="text-slate-500">Phone</p>
              <p className="font-semibold text-slate-900 mt-0.5">{user?.phone}</p>
            </div>
            <div>
              <p className="text-slate-500">District</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {user?.district || '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Address</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {user?.address || '—'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Last Login</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {formatDateTime(user?.lastLoginAt)}
              </p>
            </div>
          </div>

          {user?.organizationRef && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-brand-600" />
                Linked Organization ({user.organizationModel})
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                {user.organizationRef.name && (
                  <p>
                    <strong>Name:</strong> {user.organizationRef.name}
                  </p>
                )}
                {user.organizationRef.unitId && (
                  <p>
                    <strong>Unit ID:</strong> {user.organizationRef.unitId}
                  </p>
                )}
                {user.organizationRef.registrationNumber && (
                  <p>
                    <strong>Registration No.:</strong>{' '}
                    {user.organizationRef.registrationNumber}
                  </p>
                )}
                {user.organizationRef.serviceArea && (
                  <p>
                    <strong>Service Area:</strong>{' '}
                    {user.organizationRef.serviceArea}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
