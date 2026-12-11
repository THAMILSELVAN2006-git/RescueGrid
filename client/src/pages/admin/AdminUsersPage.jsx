import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import Modal from '../../components/Modal';
import { userApi } from '../../api/userApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_LABELS, ROLES, formatDateTime } from '../../utils/constants';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [verFilter, setVerFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userApi.list({
        role: roleFilter || undefined,
        verificationStatus: verFilter || undefined,
        search: search || undefined,
        page,
        limit: 15,
      });
      setUsers(res.items || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, verFilter, search, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleVerify = async (userId, status, reason = '') => {
    setBusy(true);
    try {
      await userApi.verify(userId, { verificationStatus: status, reason });
      toast.success(`User marked ${status.toLowerCase()}`);
      setRejectTarget(null);
      setRejectReason('');
      await loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (row) => {
    setBusy(true);
    try {
      await userApi.updateStatus(row._id, { isActive: !row.isActive });
      toast.success(
        `${row.name} ${row.isActive ? 'deactivated' : 'activated'}`
      );
      await loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'User & Organization',
      render: (row) => (
        <div className="text-xs">
          <p className="font-bold text-slate-900">{row.name}</p>
          <p className="text-slate-500">
            {row.email} • {row.phone}
          </p>
          {row.organizationRef?.name && (
            <p className="text-[11px] text-brand-700 font-medium">
              Org: {row.organizationRef.name}
            </p>
          )}
          {row.organizationRef?.unitId && (
            <p className="text-[11px] text-brand-700 font-medium">
              Unit: {row.organizationRef.unitId}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800">
          {ROLE_LABELS[row.role] || row.role}
        </span>
      ),
    },
    {
      key: 'district',
      header: 'District',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.district}</span>
      ),
    },
    {
      key: 'verificationStatus',
      header: 'Verification',
      render: (row) => <StatusBadge status={row.verificationStatus} />,
    },
    {
      key: 'isActive',
      header: 'Account',
      render: (row) => (
        <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
      ),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.verificationStatus === 'PENDING' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleVerify(row._id, 'VERIFIED')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setRejectTarget(row)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-red-200 bg-white text-red-700 hover:bg-red-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                Reject
              </button>
            </>
          )}
          {String(row._id) !== String(currentUser?._id) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleToggleActive(row)}
              className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              {row.isActive ? 'Deactivate' : 'Activate'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout
      searchQuery={search}
      onSearchChange={(v) => {
        setSearch(v);
        setPage(1);
      }}
    >
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            User Management &amp; Organization Verification
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-brand-600" />
            Approve or reject pending Ambulance, Hospital, Volunteer, and
            Resource Manager onboarding requests.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Roles</option>
              {Object.values(ROLES).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by verification status"
              value={verFilter}
              onChange={(e) => {
                setVerFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Verification States</option>
              <option value="PENDING">Pending Verification</option>
              <option value="VERIFIED">Verified</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <DataTable
            columns={columns}
            data={users}
            loading={loading}
            error={error}
            onRetry={loadUsers}
            pagination={pagination}
            onPageChange={setPage}
          />
        </div>
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Verification: ${rejectTarget?.name || ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reject-org-form"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white"
            >
              Confirm Reject
            </button>
          </>
        }
      >
        <form
          id="reject-org-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleVerify(rejectTarget._id, 'REJECTED', rejectReason);
          }}
        >
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting onboarding request..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
          />
        </form>
      </Modal>
    </DashboardLayout>
  );
}
