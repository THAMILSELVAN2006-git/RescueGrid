import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Ambulance,
  Building2,
  GitMerge,
  Package,
  Plus,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import KpiCard from '../../components/KpiCard';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import DataTable from '../../components/DataTable';
import MapPanel from '../../components/MapPanel';
import { analyticsApi } from '../../api/analyticsApi';
import { emergencyApi } from '../../api/emergencyApi';
import { ambulanceApi } from '../../api/ambulanceApi';
import { hospitalApi } from '../../api/hospitalApi';
import { resourceApi } from '../../api/resourceApi';
import { useSocket } from '../../context/SocketContext';
import {
  COIMBATORE_CENTER,
  formatEnum,
  formatRelativeTime,
} from '../../utils/constants';

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [emergencies, setEmergencies] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [queueFilter, setQueueFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const { subscribe } = useSocket();

  const loadCommandCenter = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, emRes, ambRes, hospRes, lowRes] = await Promise.all([
        analyticsApi.summary(),
        emergencyApi.list({ limit: 25, search: search || undefined }),
        ambulanceApi.list({ limit: 50 }),
        hospitalApi.list({ limit: 50 }),
        resourceApi.lowStock(),
      ]);
      setSummary(sumRes.summary);
      setEmergencies(emRes.items || []);
      setAmbulances(ambRes.items || []);
      setHospitals(hospRes.items || []);
      setLowStock(lowRes.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCommandCenter();
  }, [loadCommandCenter]);

  useEffect(() => {
    const unsubs = [
      subscribe('emergency:created', loadCommandCenter),
      subscribe('emergency:updated', loadCommandCenter),
      subscribe('ambulance:updated', loadCommandCenter),
      subscribe('hospital:updated', loadCommandCenter),
      subscribe('assignment:created', loadCommandCenter),
      subscribe('assignment:updated', loadCommandCenter),
      subscribe('resource:low_stock', loadCommandCenter),
    ];
    return () => unsubs.forEach((u) => u());
  }, [subscribe, loadCommandCenter]);

  const mapMarkers = useMemo(() => {
    const emMarkers = emergencies
      .filter((e) => !['RESOLVED', 'REJECTED'].includes(e.status))
      .map((e) => ({
        id: `em-${e._id}`,
        type: 'emergency',
        lat: e.location?.coordinates?.[1],
        lng: e.location?.coordinates?.[0],
        label: `${e.requestId} (${formatEnum(e.category)})`,
        sublabel: `${e.address} • ${formatEnum(e.status)}`,
        simulated: e.isLocationSimulated,
      }));

    const ambMarkers = ambulances.map((a) => ({
      id: `amb-${a._id}`,
      type: 'ambulance',
      lat: a.location?.coordinates?.[1],
      lng: a.location?.coordinates?.[0],
      label: `${a.unitId} (${formatEnum(a.status)})`,
      sublabel: a.serviceArea,
      simulated: a.isLocationSimulated,
    }));

    const hospMarkers = hospitals.map((h) => ({
      id: `hosp-${h._id}`,
      type: 'hospital',
      lat: h.location?.coordinates?.[1],
      lng: h.location?.coordinates?.[0],
      label: h.name,
      sublabel: `Beds: ${h.capacity?.availableBeds ?? 0} avail / ${h.capacity?.icuAvailable ?? 0} ICU`,
      simulated: h.isLocationSimulated,
    }));

    return [...emMarkers, ...ambMarkers, ...hospMarkers];
  }, [emergencies, ambulances, hospitals]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === 'NEEDS_VERIFICATION') {
      return emergencies.filter((e) =>
        ['SUBMITTED', 'UNDER_REVIEW'].includes(e.status)
      );
    }
    if (queueFilter === 'CRITICAL') {
      return emergencies.filter(
        (e) =>
          e.priority === 'CRITICAL' &&
          !['RESOLVED', 'REJECTED'].includes(e.status)
      );
    }
    return emergencies;
  }, [emergencies, queueFilter]);

  const staleHospitals = hospitals.filter((h) => h.isCapacityStale);

  const queueColumns = [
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
      header: 'Emergency Type',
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
          <p className="text-xs font-medium text-slate-800 max-w-[200px] truncate">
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
      key: 'createdAt',
      header: 'Elapsed',
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatRelativeTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          {row.status === 'VERIFIED' && (
            <Link
              to={`/admin/assignments?emergencyId=${row._id}`}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 whitespace-nowrap"
            >
              Assign Ambulance
            </Link>
          )}
          <Link
            to={`/admin/emergencies/${row._id}`}
            className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Review Request
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout searchQuery={search} onSearchChange={setSearch}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900">
                Command Center Overview
              </h1>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                Demo Data
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Tamil Nadu multi-agency request verification, resource
              coordination, and live tracking.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/citizen/report"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Request
            </Link>
            <Link
              to="/admin/assignments"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 shadow-sm"
            >
              <GitMerge className="w-3.5 h-3.5" />
              Assign Ambulance
            </Link>
          </div>
        </div>

        {/* 6 KPI Cards matching Stitch */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <KpiCard
            label="Total Emergencies"
            value={summary?.totalEmergencies ?? '—'}
            subtext={`${summary?.resolvedEmergencies ?? 0} resolved`}
            icon={AlertOctagon}
            accent="blue"
            simulated
          />
          <KpiCard
            label="Active Emergencies"
            value={summary?.activeEmergencies ?? '—'}
            subtext={`${summary?.criticalEmergencies ?? 0} critical`}
            icon={Activity}
            accent="red"
            simulated
          />
          <KpiCard
            label="Available Ambulances"
            value={summary?.availableAmbulances ?? '—'}
            subtext={`of ${summary?.totalAmbulances ?? 0} units`}
            icon={Ambulance}
            accent="green"
            simulated
          />
          <KpiCard
            label="Hospitals Online"
            value={summary?.verifiedHospitals ?? '—'}
            subtext={`${summary?.staleHospitals ?? 0} stale (>6h)`}
            icon={Building2}
            accent="blue"
            simulated
          />
          <KpiCard
            label="Active Volunteers"
            value={summary?.availableVolunteers ?? '—'}
            subtext={`of ${summary?.totalVolunteers ?? 0} verified`}
            icon={Users}
            accent="slate"
            simulated
          />
          <KpiCard
            label="Pending Assignments"
            value={summary?.pendingAssignments ?? '—'}
            subtext={`${summary?.pendingVerifications ?? 0} orgs pending`}
            icon={GitMerge}
            accent="amber"
            simulated
          />
        </div>

        {/* Operational Map + Urgent Alerts & Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8">
            <MapPanel
              title="Tamil Nadu Operational Map (Coimbatore Focus)"
              center={COIMBATORE_CENTER}
              zoom={12}
              height="h-80"
              markers={mapMarkers}
              simulatedBadge
            />
          </div>

          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Urgent Alerts &amp; Activity
              </h2>
              <span className="text-[11px] font-semibold text-red-600">
                Live Alerts
              </span>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {summary?.pendingVerifications > 0 && (
                <Link
                  to="/admin/users"
                  className="block rounded-lg border border-blue-200 bg-blue-50/70 p-3 hover:bg-blue-50"
                >
                  <p className="text-xs font-bold text-blue-900">
                    {summary.pendingVerifications} Organization Verification
                    Pending
                  </p>
                  <p className="text-[11px] text-blue-700 mt-0.5">
                    Review onboarding requests in User Management.
                  </p>
                </Link>
              )}

              {staleHospitals.map((h) => (
                <Link
                  key={h._id}
                  to="/admin/hospitals"
                  className="block rounded-lg border border-amber-200 bg-amber-50/80 p-3 hover:bg-amber-50"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    Stale Hospital Data: {h.name}
                  </div>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Last updated {formatRelativeTime(h.capacityUpdatedAt)} — do
                    not treat as guaranteed beds.
                  </p>
                </Link>
              ))}

              {lowStock.map((item) => (
                <Link
                  key={item._id}
                  to="/admin/resources"
                  className="block rounded-lg border border-red-200 bg-red-50/70 p-3 hover:bg-red-50"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-red-900">
                    <Package className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    {item.stockStatus === 'OUT' ? 'Out of Stock' : 'Low Stock'}:{' '}
                    {item.name}
                  </div>
                  <p className="text-[11px] text-red-700 mt-0.5">
                    {item.quantity} {item.unit} remaining (threshold:{' '}
                    {item.minThreshold})
                  </p>
                </Link>
              ))}

              {staleHospitals.length === 0 &&
                lowStock.length === 0 &&
                !summary?.pendingVerifications && (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No active system warnings.
                  </p>
                )}
            </div>
          </div>
        </div>

        {/* Emergency Request Queue */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Emergency Request Queue
              </h2>
              <p className="text-xs text-slate-500">
                Verify incoming requests and assign responders manually.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {[
                { key: 'ALL', label: 'All Requests' },
                { key: 'NEEDS_VERIFICATION', label: 'Needs Verification' },
                { key: 'CRITICAL', label: 'Critical Only' },
              ].map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setQueueFilter(btn.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    queueFilter === btn.key
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <DataTable
            columns={queueColumns}
            data={filteredQueue}
            loading={loading}
            error={error}
            onRetry={loadCommandCenter}
            emptyTitle="No requests match this filter"
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
