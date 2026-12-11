import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, GitMerge } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import DataTable from '../../components/DataTable';
import { emergencyApi } from '../../api/emergencyApi';
import { useSocket } from '../../context/SocketContext';
import {
  EMERGENCY_CATEGORIES,
  EMERGENCY_STATUSES,
  PRIORITY_LEVELS,
  TAMIL_NADU_DISTRICTS,
  formatDateTime,
  formatEnum,
} from '../../utils/constants';

export default function AdminEmergenciesPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const [district, setDistrict] = useState('');
  const [page, setPage] = useState(1);

  const { subscribe } = useSocket();

  const fetchEmergencies = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await emergencyApi.list({
        search: search || undefined,
        status: status || undefined,
        priority: priority || undefined,
        category: category || undefined,
        district: district || undefined,
        page,
        limit: 12,
      });
      setItems(data.items || []);
      setPagination(data.pagination || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, status, priority, category, district, page]);

  useEffect(() => {
    fetchEmergencies();
  }, [fetchEmergencies]);

  useEffect(() => {
    const u1 = subscribe('emergency:created', fetchEmergencies);
    const u2 = subscribe('emergency:updated', fetchEmergencies);
    return () => {
      u1();
      u2();
    };
  }, [subscribe, fetchEmergencies]);

  const columns = [
    {
      key: 'requestId',
      header: 'Request ID',
      render: (row) => (
        <Link
          to={`/admin/emergencies/${row._id}`}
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
      key: 'reportedBy',
      header: 'Reporter',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">
            {row.reportedBy?.name || '—'}
          </p>
          <p className="text-slate-500">{row.contactPhone}</p>
        </div>
      ),
    },
    {
      key: 'address',
      header: 'Location',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800 max-w-[200px] truncate">
            {row.address}
          </p>
          <p className="text-slate-500">{row.district}</p>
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
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Link
            to={`/admin/emergencies/${row._id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <Eye className="w-3.5 h-3.5" />
            Details
          </Link>
          {row.status === 'VERIFIED' && (
            <Link
              to={`/admin/assignments?emergencyId=${row._id}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
            >
              <GitMerge className="w-3.5 h-3.5" />
              Assign
            </Link>
          )}
        </div>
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
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Emergency Requests
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Filter, inspect, verify, and progress reported incidents.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Statuses</option>
              {EMERGENCY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatEnum(s)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priority}
              onChange={(e) => {
                setPriority(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Priorities</option>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {formatEnum(p)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Categories</option>
              {EMERGENCY_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by district"
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Districts</option>
              {TAMIL_NADU_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <DataTable
            columns={columns}
            data={items}
            loading={loading}
            error={error}
            onRetry={fetchEmergencies}
            pagination={pagination}
            onPageChange={setPage}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
