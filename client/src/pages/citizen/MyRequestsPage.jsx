import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertOctagon, CheckCircle2, Clock, Eye, PlusCircle } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import KpiCard from '../../components/KpiCard';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import DataTable from '../../components/DataTable';
import { emergencyApi } from '../../api/emergencyApi';
import { useSocket } from '../../context/SocketContext';
import {
  EMERGENCY_STATUSES,
  formatDateTime,
  formatEnum,
} from '../../utils/constants';

export default function MyRequestsPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { subscribe } = useSocket();

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await emergencyApi.mine({
        status: statusFilter || undefined,
        search: search || undefined,
        page,
        limit: 10,
      });
      setItems(data.items || []);
      setPagination(data.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const unsub1 = subscribe('emergency:updated', fetchRequests);
    const unsub2 = subscribe('emergency:created', fetchRequests);
    return () => {
      unsub1();
      unsub2();
    };
  }, [subscribe, fetchRequests]);

  const activeCount = items.filter(
    (e) => !['RESOLVED', 'REJECTED'].includes(e.status)
  ).length;
  const resolvedCount = items.filter((e) => e.status === 'RESOLVED').length;

  const columns = [
    {
      key: 'requestId',
      header: 'Request ID',
      render: (row) => (
        <Link
          to={`/citizen/requests/${row._id}`}
          className="font-mono text-xs font-bold text-brand-700 hover:underline"
        >
          {row.requestId}
        </Link>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <span className="font-medium text-slate-900">
          {formatEnum(row.category)}
        </span>
      ),
    },
    {
      key: 'address',
      header: 'Location',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-slate-800 max-w-xs truncate">
            {row.address}
          </p>
          <p className="text-[11px] text-slate-500">{row.district}</p>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <PriorityBadge priority={row.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'createdAt',
      header: 'Submitted',
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <Link
          to={`/citizen/requests/${row._id}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-brand-50 text-brand-700 hover:bg-brand-100"
        >
          <Eye className="w-3.5 h-3.5" />
          Track
        </Link>
      ),
    },
  ];

  return (
    <DashboardLayout
      searchQuery={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              My Emergency Requests
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Track live status updates from verification through resolution.
            </p>
          </div>
          <Link
            to="/citizen/report"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-700 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Report Emergency
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            label="Total Submitted"
            value={pagination?.total ?? items.length}
            icon={AlertOctagon}
            accent="blue"
          />
          <KpiCard
            label="Active On Page"
            value={activeCount}
            icon={Clock}
            accent="amber"
          />
          <KpiCard
            label="Resolved On Page"
            value={resolvedCount}
            icon={CheckCircle2}
            accent="green"
          />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Submitted Incidents
            </h2>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white text-slate-700"
              >
                <option value="">All Statuses</option>
                {EMERGENCY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatEnum(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DataTable
            columns={columns}
            data={items}
            loading={loading}
            error={error}
            onRetry={fetchRequests}
            pagination={pagination}
            onPageChange={setPage}
            emptyTitle="No emergency reports yet"
            emptyDescription="Use 'Report Emergency' to submit a new coordination request."
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
