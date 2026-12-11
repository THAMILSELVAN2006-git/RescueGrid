import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  Info,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import MapPanel from '../../components/MapPanel';
import DataTable from '../../components/DataTable';
import { emergencyApi } from '../../api/emergencyApi';
import { ambulanceApi } from '../../api/ambulanceApi';
import { hospitalApi } from '../../api/hospitalApi';
import { assignmentApi } from '../../api/assignmentApi';
import { volunteerApi } from '../../api/volunteerApi';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import {
  COIMBATORE_CENTER,
  VOLUNTEER_SKILLS,
  formatDateTime,
  formatEnum,
  formatRelativeTime,
} from '../../utils/constants';

export default function AdminAssignmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialEmId = searchParams.get('emergencyId') || '';
  const toast = useToast();
  const { subscribe } = useSocket();

  const [verifiedEmergencies, setVerifiedEmergencies] = useState([]);
  const [selectedEmergencyId, setSelectedEmergencyId] = useState(initialEmId);
  const [selectedEmergency, setSelectedEmergency] = useState(null);

  const [ambulances, setAmbulances] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [suggestions, setSuggestions] = useState(null);
  const [assignmentHistory, setAssignmentHistory] = useState([]);

  const [selectedAmbulanceId, setSelectedAmbulanceId] = useState('');
  const [selectedHospitalId, setSelectedHospitalId] = useState('');
  const [assignmentNote, setAssignmentNote] = useState('');

  // Optional volunteer support task
  const [createVolunteerTask, setCreateVolunteerTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSkills, setTaskSkills] = useState(['FIRST_AID']);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadBaseData = useCallback(async () => {
    setLoading(true);
    try {
      const [emRes, ambRes, hospRes, histRes] = await Promise.all([
        emergencyApi.list({ status: 'VERIFIED', limit: 50 }),
        ambulanceApi.list({ limit: 50 }),
        hospitalApi.list({ limit: 50 }),
        assignmentApi.list({ limit: 15 }),
      ]);

      const verified = emRes.items || [];
      setVerifiedEmergencies(verified);
      setAmbulances(ambRes.items || []);
      setHospitals(hospRes.items || []);
      setAssignmentHistory(histRes.items || []);

      if (!selectedEmergencyId && verified.length > 0) {
        setSelectedEmergencyId(verified[0]._id);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedEmergencyId, toast]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  const loadEmergencyContext = useCallback(async () => {
    if (!selectedEmergencyId) {
      setSelectedEmergency(null);
      setSuggestions(null);
      return;
    }
    try {
      const [emRes, sugRes] = await Promise.all([
        emergencyApi.getById(selectedEmergencyId),
        emergencyApi.getSuggestions(selectedEmergencyId),
      ]);
      setSelectedEmergency(emRes.emergency);
      setSuggestions(sugRes);
      setTaskTitle(
        `Field Support — ${emRes.emergency.requestId} (${emRes.emergency.address})`
      );
    } catch {
      // ignore if emergency no longer exists
    }
  }, [selectedEmergencyId]);

  useEffect(() => {
    loadEmergencyContext();
  }, [loadEmergencyContext]);

  useEffect(() => {
    const u1 = subscribe('assignment:created', loadBaseData);
    const u2 = subscribe('assignment:updated', loadBaseData);
    const u3 = subscribe('ambulance:updated', loadBaseData);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [subscribe, loadBaseData]);

  // Merge distanceKm from geospatial suggestions into ambulance/hospital lists
  const ambulanceRows = useMemo(() => {
    const distMap = new Map(
      (suggestions?.ambulances || []).map((a) => [String(a._id), a.distanceKm])
    );
    return [...ambulances]
      .map((a) => ({
        ...a,
        distanceKm: distMap.has(String(a._id)) ? distMap.get(String(a._id)) : null,
      }))
      .sort((a, b) => {
        if (a.status === 'AVAILABLE' && b.status !== 'AVAILABLE') return -1;
        if (a.status !== 'AVAILABLE' && b.status === 'AVAILABLE') return 1;
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        return a.unitId.localeCompare(b.unitId);
      });
  }, [ambulances, suggestions]);

  const hospitalRows = useMemo(() => {
    const distMap = new Map(
      (suggestions?.hospitals || []).map((h) => [String(h._id), h.distanceKm])
    );
    return [...hospitals]
      .filter((h) => h.verificationStatus === 'VERIFIED')
      .map((h) => ({
        ...h,
        distanceKm: distMap.has(String(h._id)) ? distMap.get(String(h._id)) : null,
      }))
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        return a.name.localeCompare(b.name);
      });
  }, [hospitals, suggestions]);

  const mapMarkers = useMemo(() => {
    const list = [];
    if (selectedEmergency?.location?.coordinates) {
      list.push({
        id: `em-${selectedEmergency._id}`,
        type: 'emergency',
        lat: selectedEmergency.location.coordinates[1],
        lng: selectedEmergency.location.coordinates[0],
        label: selectedEmergency.requestId,
        sublabel: selectedEmergency.address,
        simulated: selectedEmergency.isLocationSimulated,
      });
    }
    ambulanceRows.forEach((a) => {
      list.push({
        id: `amb-${a._id}`,
        type: 'ambulance',
        lat: a.location?.coordinates?.[1],
        lng: a.location?.coordinates?.[0],
        label: `${a.unitId} (${formatEnum(a.status)})`,
        sublabel:
          a.distanceKm !== null ? `${a.distanceKm} km away` : a.serviceArea,
        simulated: a.isLocationSimulated,
      });
    });
    hospitalRows.forEach((h) => {
      list.push({
        id: `hosp-${h._id}`,
        type: 'hospital',
        lat: h.location?.coordinates?.[1],
        lng: h.location?.coordinates?.[0],
        label: h.name,
        sublabel: `${h.capacity?.availableBeds ?? 0} beds avail`,
        simulated: h.isLocationSimulated,
      });
    });
    return list;
  }, [selectedEmergency, ambulanceRows, hospitalRows]);

  const selectedAmbulance = ambulanceRows.find(
    (a) => a._id === selectedAmbulanceId
  );
  const selectedHospital = hospitalRows.find(
    (h) => h._id === selectedHospitalId
  );

  const handleConfirmAssignment = async () => {
    if (!selectedEmergencyId) {
      toast.warning('Please select a verified emergency request');
      return;
    }
    if (!selectedAmbulanceId) {
      toast.warning('Please select an AVAILABLE ambulance unit');
      return;
    }

    setSubmitting(true);
    try {
      await assignmentApi.create({
        emergencyId: selectedEmergencyId,
        ambulanceId: selectedAmbulanceId,
        hospitalId: selectedHospitalId || null,
        note: assignmentNote || undefined,
      });

      if (createVolunteerTask && taskTitle.trim()) {
        await volunteerApi.createTask({
          title: taskTitle.trim(),
          description: `Volunteer coordination task linked to ${selectedEmergency?.requestId || 'incident'}`,
          relatedEmergency: selectedEmergencyId,
          requiredSkills: taskSkills,
          district: selectedEmergency?.district || 'Coimbatore',
          locationAddress: selectedEmergency?.address || 'Coimbatore',
        });
      }

      toast.success('Assignment confirmed and notifications dispatched');
      setSelectedAmbulanceId('');
      setSelectedHospitalId('');
      setAssignmentNote('');
      setCreateVolunteerTask(false);
      setSelectedEmergencyId('');
      setSearchParams({});
      await loadBaseData();
    } catch (err) {
      toast.error(err.message);
      await loadBaseData();
    } finally {
      setSubmitting(false);
    }
  };

  const historyColumns = [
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
      key: 'resources',
      header: 'Assigned Resources',
      render: (row) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-900">
            {row.ambulance?.unitId}
          </span>
          {row.hospital && (
            <span className="text-slate-500"> → {row.hospital.name}</span>
          )}
        </div>
      ),
    },
    {
      key: 'assignedBy',
      header: 'Operator',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.assignedBy?.name || '—'}
        </span>
      ),
    },
    {
      key: 'assignmentStatus',
      header: 'Unit Status',
      render: (row) => <StatusBadge status={row.assignmentStatus} />,
    },
    {
      key: 'referralStatus',
      header: 'Referral',
      render: (row) =>
        row.referralStatus ? (
          <StatusBadge status={row.referralStatus} />
        ) : (
          <span className="text-xs text-slate-400">None</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                Resource Assignment &amp; Coordination
              </h1>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Coimbatore Demo
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              Recommendations are advisory only (geospatial $near). Availability
              is simulated; the human operator makes the final decision.
            </p>
          </div>
        </div>

        {/* 1. Selected Emergency Selector */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900">
              1. Selected Emergency Request (Must be VERIFIED)
            </h2>
            <select
              aria-label="Select verified emergency request"
              value={selectedEmergencyId}
              onChange={(e) => {
                setSelectedEmergencyId(e.target.value);
                if (e.target.value) {
                  setSearchParams({ emergencyId: e.target.value });
                } else {
                  setSearchParams({});
                }
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white min-w-[280px]"
            >
              <option value="">Select a VERIFIED emergency...</option>
              {verifiedEmergencies.map((em) => (
                <option key={em._id} value={em._id}>
                  {em.requestId} — {formatEnum(em.category)} ({em.address})
                </option>
              ))}
            </select>
          </div>

          {selectedEmergency ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs bg-slate-50 rounded-lg p-3.5 border border-slate-100">
              <div>
                <p className="text-slate-500">Request ID</p>
                <Link
                  to={`/admin/emergencies/${selectedEmergency._id}`}
                  className="font-mono font-bold text-brand-700 hover:underline"
                >
                  {selectedEmergency.requestId}
                </Link>
              </div>
              <div>
                <p className="text-slate-500">Category</p>
                <p className="font-semibold text-slate-900">
                  {formatEnum(selectedEmergency.category)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Priority</p>
                <PriorityBadge priority={selectedEmergency.priority} />
              </div>
              <div>
                <p className="text-slate-500">Location</p>
                <p className="font-medium text-slate-800 truncate">
                  {selectedEmergency.address}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Verification</p>
                <StatusBadge status={selectedEmergency.status} />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {verifiedEmergencies.length === 0
                ? 'No VERIFIED emergencies awaiting assignment. Verify a SUBMITTED request first.'
                : 'Select a verified emergency request above to view nearest suggested resources.'}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Coordination Columns */}
          <div className="lg:col-span-8 space-y-5">
            <MapPanel
              title="Coordination Map (Demo Coordinates Only)"
              center={
                selectedEmergency?.location?.coordinates
                  ? [
                      selectedEmergency.location.coordinates[1],
                      selectedEmergency.location.coordinates[0],
                    ]
                  : COIMBATORE_CENTER
              }
              zoom={12}
              height="h-64"
              markers={mapMarkers}
              simulatedBadge
            />

            {/* 2. Select Ambulance Unit (Required) */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    2. Select Ambulance Unit (Required)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Unavailable units are locked to prevent double assignment.
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-brand-700 bg-blue-50 px-2.5 py-1 rounded-full">
                  $near Suggested
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-3 py-2.5">Select</th>
                      <th className="px-3 py-2.5">Unit ID</th>
                      <th className="px-3 py-2.5">Reg. No.</th>
                      <th className="px-3 py-2.5">Service Area</th>
                      <th className="px-3 py-2.5">Distance</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ambulanceRows.map((amb) => {
                      const available = amb.status === 'AVAILABLE';
                      return (
                        <tr
                          key={amb._id}
                          className={
                            available
                              ? 'hover:bg-blue-50/40 cursor-pointer'
                              : 'opacity-55 bg-slate-50/50'
                          }
                          onClick={() => available && setSelectedAmbulanceId(amb._id)}
                        >
                          <td className="px-3 py-2.5">
                            <input
                              type="radio"
                              name="ambulance-unit"
                              aria-label={`Select ${amb.unitId}`}
                              disabled={!available}
                              checked={selectedAmbulanceId === amb._id}
                              onChange={() => setSelectedAmbulanceId(amb._id)}
                            />
                          </td>
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            {amb.unitId}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-600">
                            {amb.registrationNumber}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {amb.serviceArea}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {amb.distanceKm !== null ? `${amb.distanceKm} km` : '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge status={amb.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 3. Hospital Referral + 4. Volunteer Support */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    3. Hospital Referral (Optional)
                  </h2>
                  {selectedHospitalId && (
                    <button
                      type="button"
                      onClick={() => setSelectedHospitalId('')}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {hospitalRows.map((h) => (
                    <label
                      key={h._id}
                      className={`block p-3 rounded-lg border cursor-pointer transition-colors ${
                        selectedHospitalId === h._id
                          ? 'border-brand-500 bg-blue-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="hospital-referral"
                          checked={selectedHospitalId === h._id}
                          onChange={() => setSelectedHospitalId(h._id)}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-900 truncate">
                              {h.name}
                            </span>
                            {h.distanceKm !== null && (
                              <span className="text-[11px] font-semibold text-brand-700 shrink-0">
                                {h.distanceKm} km
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600">
                            {h.capacity?.availableBeds ?? 0} Beds •{' '}
                            {h.capacity?.emergencyBeds ?? 0} Emerg •{' '}
                            {h.capacity?.icuAvailable ?? 0} ICU
                          </p>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-500">
                              Updated {formatRelativeTime(h.capacityUpdatedAt)}
                            </span>
                            {h.isCapacityStale && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                                <AlertTriangle className="w-3 h-3" />
                                Stale (&gt;6h)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  4. Volunteer Support (Optional)
                </h2>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createVolunteerTask}
                    onChange={(e) => setCreateVolunteerTask(e.target.checked)}
                    className="rounded border-slate-300 text-brand-600"
                  />
                  Create linked Volunteer Task on confirmation
                </label>

                {createVolunteerTask && (
                  <div className="space-y-3 pt-1">
                    <input
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="Volunteer task title"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {VOLUNTEER_SKILLS.map((sk) => (
                        <button
                          key={sk.value}
                          type="button"
                          onClick={() =>
                            setTaskSkills((prev) =>
                              prev.includes(sk.value)
                                ? prev.filter((s) => s !== sk.value)
                                : [...prev, sk.value]
                            )
                          }
                          className={`px-2 py-1 rounded-full text-[11px] font-semibold border ${
                            taskSkills.includes(sk.value)
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {sk.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Summary Sidebar */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                Assignment Summary
              </h2>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Emergency</span>
                  <span className="font-semibold text-slate-900">
                    {selectedEmergency?.requestId || 'Not selected'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Ambulance</span>
                  <span className="font-semibold text-slate-900">
                    {selectedAmbulance?.unitId || 'Required'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Hospital Referral</span>
                  <span className="font-semibold text-slate-900 text-right max-w-[170px] truncate">
                    {selectedHospital?.name || 'Optional / None'}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Volunteer Task</span>
                  <span className="font-semibold text-slate-900">
                    {createVolunteerTask ? 'Yes (Open Task)' : 'No'}
                  </span>
                </div>
              </div>

              {selectedHospital?.isCapacityStale && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  <strong>Advisory:</strong> Selected hospital capacity data is
                  stale (&gt;6h) and is not a guaranteed bed reservation.
                </div>
              )}

              <textarea
                rows={2}
                value={assignmentNote}
                onChange={(e) => setAssignmentNote(e.target.value)}
                placeholder="Dispatch instructions for ambulance/hospital (optional)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />

              <button
                type="button"
                disabled={
                  submitting ||
                  !selectedEmergencyId ||
                  !selectedAmbulanceId ||
                  selectedEmergency?.status !== 'VERIFIED'
                }
                onClick={handleConfirmAssignment}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Confirming...' : 'Confirm Assignment'}
              </button>
            </div>
          </div>
        </div>

        {/* Assignment History */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-brand-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Assignment History &amp; Coordination Activity
            </h2>
          </div>
          <DataTable
            columns={historyColumns}
            data={assignmentHistory}
            loading={loading}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
