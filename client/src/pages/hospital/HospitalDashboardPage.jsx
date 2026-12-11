import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  Building2,
  CheckCircle2,
  Clock,
  HeartPulse,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import KpiCard from '../../components/KpiCard';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import DataTable from '../../components/DataTable';
import MapPanel from '../../components/MapPanel';
import Modal from '../../components/Modal';
import FormField from '../../components/FormField';
import { hospitalApi } from '../../api/hospitalApi';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import {
  COIMBATORE_CENTER,
  formatDateTime,
  formatEnum,
  formatRelativeTime,
} from '../../utils/constants';

export default function HospitalDashboardPage() {
  const toast = useToast();
  const { subscribe } = useSocket();

  const [hospital, setHospital] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [capForm, setCapForm] = useState({
    totalBeds: 0,
    availableBeds: 0,
    emergencyBeds: 0,
    icuAvailable: 0,
  });

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hRes, refRes] = await Promise.all([
        hospitalApi.me(),
        hospitalApi.myReferrals({ limit: 25 }),
      ]);
      setHospital(hRes.hospital);
      if (hRes.hospital?.capacity) {
        setCapForm({
          totalBeds: hRes.hospital.capacity.totalBeds ?? 0,
          availableBeds: hRes.hospital.capacity.availableBeds ?? 0,
          emergencyBeds: hRes.hospital.capacity.emergencyBeds ?? 0,
          icuAvailable: hRes.hospital.capacity.icuAvailable ?? 0,
        });
      }
      setReferrals(refRes.items || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const u1 = subscribe('assignment:created', loadData);
    const u2 = subscribe('assignment:updated', loadData);
    return () => {
      u1();
      u2();
    };
  }, [subscribe, loadData]);

  const handleCapacitySave = async (e) => {
    e.preventDefault();
    if (!hospital) return;
    setBusy(true);
    try {
      const res = await hospitalApi.updateCapacity(hospital._id, {
        totalBeds: Number(capForm.totalBeds),
        availableBeds: Number(capForm.availableBeds),
        emergencyBeds: Number(capForm.emergencyBeds),
        icuAvailable: Number(capForm.icuAvailable),
      });
      setHospital(res.hospital);
      toast.success('Hospital capacity updated and timestamped');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRespondReferral = async (assignmentId, status, reason = '') => {
    setBusy(true);
    try {
      await hospitalApi.respondReferral(assignmentId, { status, reason });
      toast.success(`Referral ${status.toLowerCase()}`);
      setRejectTarget(null);
      setRejectReason('');
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const referralColumns = [
    {
      key: 'emergency',
      header: 'Request ID',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-brand-700">
          {row.emergency?.requestId || '—'}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Emergency Type',
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-slate-900">
            {formatEnum(row.emergency?.category)}
          </p>
          {row.emergency?.priority && (
            <PriorityBadge priority={row.emergency.priority} />
          )}
        </div>
      ),
    },
    {
      key: 'ambulance',
      header: 'Linked Ambulance',
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">
            {row.ambulance?.unitId || '—'}
          </p>
          <p className="text-slate-500">{row.ambulance?.registrationNumber}</p>
        </div>
      ),
    },
    {
      key: 'referralStatus',
      header: 'Referral Status',
      render: (row) => <StatusBadge status={row.referralStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) =>
        row.referralStatus === 'PENDING' ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleRespondReferral(row._id, 'ACCEPTED')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept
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
          </div>
        ) : (
          <span className="text-xs text-slate-400">Responded</span>
        ),
    },
  ];

  const coords = hospital?.location?.coordinates || [
    COIMBATORE_CENTER[1],
    COIMBATORE_CENTER[0],
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {hospital?.name || 'Hospital Dashboard'}
                </h1>
                {hospital && (
                  <StatusBadge status={hospital.verificationStatus} />
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {hospital?.address} • {hospital?.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              Last updated:{' '}
              {hospital
                ? `${formatDateTime(hospital.capacityUpdatedAt)} (${formatRelativeTime(
                    hospital.capacityUpdatedAt
                  )})`
                : '—'}
            </span>
            {hospital?.isCapacityStale && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                Stale (&gt;{hospital.staleThresholdHours}h)
              </span>
            )}
          </div>
        </div>

        {/* Bed Availability Disclaimer */}
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Bed Availability Disclaimer:</strong> Bed counts are
            self-reported operational estimates for coordination only and do not
            constitute guaranteed reservations. Update regularly to avoid stale
            warnings.
          </span>
        </div>

        {/* 4 Capacity KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Beds"
            value={hospital?.capacity?.totalBeds ?? '—'}
            icon={BedDouble}
            accent="slate"
            simulated
          />
          <KpiCard
            label="Available Beds"
            value={hospital?.capacity?.availableBeds ?? '—'}
            icon={BedDouble}
            accent="green"
            simulated
          />
          <KpiCard
            label="Emergency Beds"
            value={hospital?.capacity?.emergencyBeds ?? '—'}
            icon={HeartPulse}
            accent="amber"
            simulated
          />
          <KpiCard
            label="ICU Available"
            value={hospital?.capacity?.icuAvailable ?? '—'}
            icon={HeartPulse}
            accent="blue"
            simulated
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Update Capacity Form */}
          <form
            onSubmit={handleCapacitySave}
            className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Update Resource Availability
              </h2>
              <p className="text-xs text-slate-500">
                Submitting refreshes the public capacityUpdatedAt timestamp.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField label="Total Beds" htmlFor="h-total" required>
                <input
                  id="h-total"
                  type="number"
                  min={0}
                  required
                  value={capForm.totalBeds}
                  onChange={(e) =>
                    setCapForm({ ...capForm, totalBeds: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </FormField>
              <FormField label="Available Beds" htmlFor="h-avail" required>
                <input
                  id="h-avail"
                  type="number"
                  min={0}
                  required
                  value={capForm.availableBeds}
                  onChange={(e) =>
                    setCapForm({ ...capForm, availableBeds: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </FormField>
              <FormField label="Emergency Beds" htmlFor="h-emerg" required>
                <input
                  id="h-emerg"
                  type="number"
                  min={0}
                  required
                  value={capForm.emergencyBeds}
                  onChange={(e) =>
                    setCapForm({ ...capForm, emergencyBeds: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </FormField>
              <FormField label="ICU Available" htmlFor="h-icu" required>
                <input
                  id="h-icu"
                  type="number"
                  min={0}
                  required
                  value={capForm.icuAvailable}
                  onChange={(e) =>
                    setCapForm({ ...capForm, icuAvailable: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
              </FormField>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {busy ? 'Updating...' : 'Update Availability'}
            </button>
          </form>

          {/* Hospital Map */}
          <div className="lg:col-span-6">
            <MapPanel
              title="Hospital Location & Coordinates"
              center={[coords[1], coords[0]]}
              zoom={13}
              height="h-64"
              simulatedBadge={hospital?.isLocationSimulated !== false}
              markers={
                hospital
                  ? [
                      {
                        id: hospital._id,
                        type: 'hospital',
                        lat: coords[1],
                        lng: coords[0],
                        label: hospital.name,
                        sublabel: hospital.address,
                        simulated: hospital.isLocationSimulated,
                      },
                    ]
                  : []
              }
            />
          </div>
        </div>

        {/* Incoming Referrals */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Incoming Emergency Referrals
            </h2>
          </div>
          <DataTable
            columns={referralColumns}
            data={referrals}
            loading={loading}
            error={error}
            onRetry={loadData}
            emptyTitle="No emergency referrals yet"
            emptyDescription="Referrals assigned to your hospital by operators will appear here."
          />
        </div>
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Hospital Referral"
        subtitle="Provide a reason so the operator can reroute to another facility."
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
              form="reject-referral-form"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700"
            >
              Confirm Rejection
            </button>
          </>
        }
      >
        <form
          id="reject-referral-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleRespondReferral(rejectTarget._id, 'REJECTED', rejectReason);
          }}
        >
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g., Trauma ICU beds currently full"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
          />
        </form>
      </Modal>
    </DashboardLayout>
  );
}
