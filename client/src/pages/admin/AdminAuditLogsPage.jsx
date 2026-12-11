import { useCallback, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import DataTable from '../../components/DataTable';
import { auditApi } from '../../api/userApi';
import { ROLE_LABELS, ROLES, formatDateTime } from '../../utils/constants';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [role, setRole] = useState('');
  const [entityType, setEntityType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditApi.list({
        role: role || undefined,
        entityType: entityType || undefined,
        search: search || undefined,
        page,
        limit: 20,
      });
      setLogs(res.items || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [role, entityType, search, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = [
    {
      key: 'at',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatDateTime(row.at)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-900">
            {row.actor?.name || 'System'}
          </p>
          <p className="text-slate-500">{row.role}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-brand-700">
          {row.action}
        </span>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (row) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-800">{row.entityType}</span>
          {row.entityId && (
            <p className="font-mono text-[11px] text-slate-500 truncate max-w-[160px]">
              {row.entityId}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      render: (row) => (
        <code className="text-[11px] text-slate-600 block max-w-xs truncate">
          {JSON.stringify(row.metadata || {})}
        </code>
      ),
    },
    {
      key: 'ip',
      header: 'IP',
      render: (row) => (
        <span className="font-mono text-xs text-slate-500">{row.ip || '—'}</span>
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Audit Logs</h1>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              Append-only immutable operational ledger (read-only; no edit or
              delete endpoints).
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by actor role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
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
              aria-label="Filter by entity type"
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Entities</option>
              {[
                'User',
                'EmergencyRequest',
                'Assignment',
                'Ambulance',
                'Hospital',
                'Volunteer',
                'VolunteerTask',
                'ResourceItem',
                'Analytics',
              ].map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>

          <DataTable
            columns={columns}
            data={logs}
            loading={loading}
            error={error}
            onRetry={loadLogs}
            pagination={pagination}
            onPageChange={setPage}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
