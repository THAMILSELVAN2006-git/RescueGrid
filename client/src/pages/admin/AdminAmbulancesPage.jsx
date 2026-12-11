import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import { ambulanceApi } from '../../api/ambulanceApi';
import { useSocket } from '../../context/SocketContext';
import { formatEnum, formatRelativeTime } from '../../utils/constants';

export default function AdminAmbulancesPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { subscribe } = useSocket();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ambulanceApi.list({
        status: status || undefined,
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
  }, [status, search, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => subscribe('ambulance:updated', loadData), [subscribe, loadData]);

  const columns = [
    {
      key: 'unitId',
      header: 'Unit ID',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-slate-900">
          {row.unitId}
        </span>
      ),
    },
    {
      key: 'registrationNumber',
      header: 'Registration',
      render: (row) => (
        <span className="font-mono text-xs text-slate-600">
          {row.registrationNumber}
        </span>
      ),
    },
    {
      key: 'serviceArea',
      header: 'Service Area',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{row.serviceArea}</p>
          <p className="text-slate-500">{row.district}</p>
        </div>
      ),
    },
    {
      key: 'team',
      header: 'Team Lead',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{row.owner?.name || '—'}</p>
          <p className="text-slate-500">{row.owner?.phone || ''}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'locationUpdatedAt',
      header: 'Location Update',
      render: (row) => (
        <div className="text-xs">
          <span className="text-slate-600">
            {formatRelativeTime(row.locationUpdatedAt)}
          </span>
          {row.isLocationSimulated && (
            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
              Simulated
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
            Ambulance Fleet
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor unit availability, service areas, and simulated GPS updates.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <select
              aria-label="Filter ambulance status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Statuses</option>
              {[
                'AVAILABLE',
                'ASSIGNED',
                'EN_ROUTE',
                'ON_SCENE',
                'OUT_OF_SERVICE',
              ].map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </select>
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
