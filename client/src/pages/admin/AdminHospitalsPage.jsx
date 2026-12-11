import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import { hospitalApi } from '../../api/hospitalApi';
import { useSocket } from '../../context/SocketContext';
import { formatDateTime, formatRelativeTime } from '../../utils/constants';

export default function AdminHospitalsPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [staleOnly, setStaleOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { subscribe } = useSocket();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await hospitalApi.list({
        staleOnly: staleOnly ? 'true' : undefined,
        search: search || undefined,
        page,
        limit: 15,
      });
      setItems(res.items || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [staleOnly, search, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => subscribe('hospital:updated', loadData), [subscribe, loadData]);

  const columns = [
    {
      key: 'name',
      header: 'Hospital',
      render: (row) => (
        <div className="text-xs">
          <p className="font-bold text-slate-900">{row.name}</p>
          <p className="text-slate-500">
            {row.registrationNumber} • {row.district}
          </p>
        </div>
      ),
    },
    {
      key: 'verificationStatus',
      header: 'Verification',
      render: (row) => <StatusBadge status={row.verificationStatus} />,
    },
    {
      key: 'beds',
      header: 'Capacity (Demo)',
      render: (row) => (
        <div className="text-xs font-mono">
          <span className="font-bold text-emerald-700">
            {row.capacity?.availableBeds ?? 0}
          </span>{' '}
          / {row.capacity?.totalBeds ?? 0} Beds •{' '}
          <span className="font-semibold text-brand-700">
            {row.capacity?.icuAvailable ?? 0} ICU
          </span>{' '}
          • {row.capacity?.emergencyBeds ?? 0} Emerg
        </div>
      ),
    },
    {
      key: 'capacityUpdatedAt',
      header: 'Last Updated',
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <p className="text-slate-700">
            {formatRelativeTime(row.capacityUpdatedAt)} (
            {formatDateTime(row.capacityUpdatedAt)})
          </p>
          {row.isCapacityStale && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[11px]">
              <AlertTriangle className="w-3 h-3" />
              Stale (&gt;{row.staleThresholdHours}h) — Not Guaranteed
            </span>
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
            Hospitals Directory &amp; Capacity
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Hospital capacity figures carry mandatory last-updated timestamps;
            stale records are visibly flagged.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={staleOnly}
                onChange={(e) => {
                  setStaleOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300 text-amber-600"
              />
              Show Stale Capacity Only (&gt;6h)
            </label>
          </div>
          <DataTable
            columns={columns}
            data={items}
            loading={loading}
            error={error}
            onRetry={loadData}
            pagination={pagination}
            onPageChange={setPage}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
