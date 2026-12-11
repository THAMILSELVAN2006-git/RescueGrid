import { useCallback, useEffect, useState } from 'react';
import {
  Ambulance as AmbulanceIcon,
  CheckCircle2,
  MapPin,
  Navigation,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import MapPanel from '../../components/MapPanel';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import { ambulanceApi } from '../../api/ambulanceApi';
import { assignmentApi } from '../../api/assignmentApi';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import {
  COIMBATORE_CENTER,
  formatDateTime,
  formatEnum,
} from '../../utils/constants';

export default function AmbulanceDashboardPage() {
  const toast = useToast();
  const { subscribe } = useSocket();

  const [unit, setUnit] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineReason, setDeclineReason] = useState('');
  const [locationInput, setLocationInput] = useState({
    lat: COIMBATORE_CENTER[0],
    lng: COIMBATORE_CENTER[1],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [unitRes, assignRes] = await Promise.all([
        ambulanceApi.me(),
        assignmentApi.mine({ limit: 20 }),
      ]);
      setUnit(unitRes.ambulance);
      if (unitRes.ambulance?.location?.coordinates) {
        setLocationInput({
          lng: unitRes.ambulance.location.coordinates[0],
          lat: unitRes.ambulance.location.coordinates[1],
        });
      }
      setAssignments(assignRes.items || []);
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

  const handleToggleAvailability = async (nextStatus) => {
    if (!unit) return;
    setBusy(true);
    try {
      const res = await ambulanceApi.updateStatus(unit._id, { status: nextStatus });
      setUnit(res.ambulance);
      toast.success(`Unit status set to ${formatEnum(nextStatus)}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateLocation = async (lngVal, latVal) => {
    if (!unit) return;
    setBusy(true);
    try {
      const res = await ambulanceApi.updateLocation(unit._id, {
        coordinates: [Number(lngVal), Number(latVal)],
        isLocationSimulated: true,
      });
      setUnit(res.ambulance);
      toast.success('Simulated unit location updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async (assignmentId) => {
    setBusy(true);
    try {
      await assignmentApi.accept(assignmentId);
      toast.success('Assignment accepted');
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineSubmit = async (e) => {
    e.preventDefault();
    if (!declineTarget) return;
    setBusy(true);
    try {
      await assignmentApi.decline(declineTarget._id, { reason: declineReason });
      toast.success('Assignment declined; unit is available again');
      setDeclineTarget(null);
      setDeclineReason('');
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleProgress = async (assignmentId, status) => {
    setBusy(true);
    try {
      await assignmentApi.progress(assignmentId, { status });
      toast.success(`Progress updated to ${formatEnum(status)}`);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const activeAssignments = assignments.filter((a) =>
    ['ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ON_SCENE'].includes(a.assignmentStatus)
  );
  const pastAssignments = assignments.filter((a) =>
    ['COMPLETED', 'DECLINED'].includes(a.assignmentStatus)
  );

  const mapMarkers = [];
  if (unit?.location?.coordinates) {
    mapMarkers.push({
      id: `unit-${unit._id}`,
      type: 'ambulance',
      lat: unit.location.coordinates[1],
      lng: unit.location.coordinates[0],
      label: unit.unitId,
      sublabel: unit.serviceArea,
      simulated: unit.isLocationSimulated,
    });
  }
  activeAssignments.forEach((a) => {
    if (a.emergency?.location?.coordinates) {
      mapMarkers.push({
        id: `em-${a._id}`,
        type: 'emergency',
        lat: a.emergency.location.coordinates[1],
        lng: a.emergency.location.coordinates[0],
        label: a.emergency.requestId,
        sublabel: a.emergency.address,
        simulated: a.emergency.isLocationSimulated,
      });
    }
    if (a.hospital?.location?.coordinates) {
      mapMarkers.push({
        id: `hosp-${a._id}`,
        type: 'hospital',
        lat: a.hospital.location.coordinates[1],
        lng: a.hospital.location.coordinates[0],
        label: a.hospital.name,
        sublabel: 'Referral Hospital',
        simulated: true,
      });
    }
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-brand-600 flex items-center justify-center">
              <AmbulanceIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {unit?.unitId || 'Ambulance Unit'}
                </h1>
                {unit && <StatusBadge status={unit.status} />}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {unit?.registrationNumber} • {unit?.serviceArea}
              </p>
            </div>
          </div>

          {unit && ['AVAILABLE', 'OUT_OF_SERVICE'].includes(unit.status) && (
            <div className="flex items-center gap-2">
              {unit.status === 'AVAILABLE' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleAvailability('OUT_OF_SERVICE')}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                >
                  Set Out of Service
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleAvailability('AVAILABLE')}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Mark Unit Available
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Assignments */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                Active Assigned Emergencies ({activeAssignments.length})
              </h2>

              {loading ? (
                <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
              ) : error ? (
                <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 flex items-center justify-between gap-3">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={loadData}
                    className="px-3 py-1 rounded bg-white border border-red-200 font-semibold"
                  >
                    Retry
                  </button>
                </div>
              ) : activeAssignments.length === 0 ? (
                <EmptyState
                  title="No active assignments"
                  description="Your unit has no active emergency dispatch right now."
                />
              ) : (
                <div className="space-y-4">
                  {activeAssignments.map((a) => (
                    <div
                      key={a._id}
                      className="rounded-xl border border-slate-200 p-4 bg-slate-50/70 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-brand-700">
                            {a.emergency?.requestId}
                          </span>
                          <StatusBadge status={a.assignmentStatus} />
                          {a.emergency?.priority && (
                            <PriorityBadge priority={a.emergency.priority} />
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          Assigned {formatDateTime(a.createdAt)}
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        <p className="font-bold text-slate-900">
                          {formatEnum(a.emergency?.category)} —{' '}
                          {a.emergency?.address}
                        </p>
                        <p className="text-slate-600">
                          {a.emergency?.description}
                        </p>
                        <p className="text-slate-500">
                          Contact: {a.emergency?.contactPhone}
                          {a.hospital ? ` • Referral: ${a.hospital.name}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {a.assignmentStatus === 'ASSIGNED' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleAccept(a._id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Accept Assignment
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeclineTarget(a)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-200 bg-white text-red-700 hover:bg-red-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Decline
                            </button>
                          </>
                        )}

                        {a.assignmentStatus === 'ACCEPTED' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleProgress(a._id, 'EN_ROUTE')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Mark En Route
                          </button>
                        )}

                        {a.assignmentStatus === 'EN_ROUTE' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleProgress(a._id, 'ON_SCENE')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Mark On Scene
                          </button>
                        )}

                        {a.assignmentStatus === 'ON_SCENE' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleProgress(a._id, 'COMPLETED')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Completed
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Vehicle Profile & History */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Unit Crew &amp; Past Assignments
              </h2>
              {unit?.team?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {unit.team.map((m, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <strong>{m.name}</strong> ({m.role}) • {m.phone}
                    </span>
                  ))}
                </div>
              )}
              {pastAssignments.length > 0 ? (
                <div className="divide-y divide-slate-100 text-xs pt-2">
                  {pastAssignments.slice(0, 6).map((p) => (
                    <div
                      key={p._id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-mono font-semibold text-slate-800">
                        {p.emergency?.requestId || 'Incident'}
                      </span>
                      <StatusBadge status={p.assignmentStatus} />
                      <span className="text-slate-500">
                        {formatDateTime(p.updatedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No completed or declined assignments recorded yet.
                </p>
              )}
            </div>
          </div>

          {/* Right Location Sharing Panel */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Vehicle &amp; Destination (Demo Coordinates)
                </h2>
                <p className="text-xs text-slate-500">
                  Click anywhere on the map to update simulated unit position.
                </p>
              </div>

              <MapPanel
                center={[
                  Number(locationInput.lat) || COIMBATORE_CENTER[0],
                  Number(locationInput.lng) || COIMBATORE_CENTER[1],
                ]}
                zoom={12}
                height="h-64"
                markers={mapMarkers}
                simulatedBadge
                onPickLocation={([lng, lat]) => {
                  const nLng = Number(lng.toFixed(6));
                  const nLat = Number(lat.toFixed(6));
                  setLocationInput({ lng: nLng, lat: nLat });
                  handleUpdateLocation(nLng, nLat);
                }}
              />

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label
                    htmlFor="amb-lat"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    Latitude
                  </label>
                  <input
                    id="amb-lat"
                    type="number"
                    step="0.0001"
                    value={locationInput.lat}
                    onChange={(e) =>
                      setLocationInput((p) => ({ ...p, lat: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor="amb-lng"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    Longitude
                  </label>
                  <input
                    id="amb-lng"
                    type="number"
                    step="0.0001"
                    value={locationInput.lng}
                    onChange={(e) =>
                      setLocationInput((p) => ({ ...p, lng: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleUpdateLocation(locationInput.lng, locationInput.lat)
                }
                className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-navy-900 text-white hover:bg-navy-800"
              >
                Update Unit Location
              </button>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(declineTarget)}
        onClose={() => setDeclineTarget(null)}
        title="Decline Assignment"
        subtitle="Provide a reason so the operator can reassign another unit."
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeclineTarget(null)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="decline-assignment-form"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700"
            >
              Confirm Decline
            </button>
          </>
        }
      >
        <form id="decline-assignment-form" onSubmit={handleDeclineSubmit}>
          <textarea
            rows={3}
            required
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            placeholder="e.g., Mechanical fault, out of oxygen, or stuck in block"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
          />
        </form>
      </Modal>
    </DashboardLayout>
  );
}
