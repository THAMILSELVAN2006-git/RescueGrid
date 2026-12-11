import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  GitMerge,
  MessageSquarePlus,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import MapPanel from '../../components/MapPanel';
import Timeline from '../../components/Timeline';
import Modal from '../../components/Modal';
import { emergencyApi } from '../../api/emergencyApi';
import { assignmentApi } from '../../api/assignmentApi';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import {
  PRIORITY_LEVELS,
  formatDateTime,
  formatEnum,
} from '../../utils/constants';

export default function AdminEmergencyDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { subscribe, joinEmergencyRoom, leaveEmergencyRoom } = useSocket();

  const [emergency, setEmergency] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedPriority, setSelectedPriority] = useState('MEDIUM');
  const [verifyNote, setVerifyNote] = useState('');
  const [noteText, setNoteText] = useState('');
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [emRes, assignRes] = await Promise.all([
        emergencyApi.getById(id),
        assignmentApi.list({ emergencyId: id, limit: 20 }),
      ]);
      setEmergency(emRes.emergency);
      setSelectedPriority(emRes.emergency.priority);
      setAssignments(assignRes.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
    joinEmergencyRoom(id);
    const unsub1 = subscribe('emergency:updated', (updated) => {
      if (String(updated._id) === String(id)) {
        setEmergency(updated);
        setSelectedPriority(updated.priority);
      }
    });
    const unsub2 = subscribe('assignment:updated', loadData);
    return () => {
      leaveEmergencyRoom(id);
      unsub1();
      unsub2();
    };
  }, [id, loadData, joinEmergencyRoom, leaveEmergencyRoom, subscribe]);

  const handleVerify = async () => {
    setActionBusy(true);
    try {
      const res = await emergencyApi.verify(id, {
        priority: selectedPriority,
        note: verifyNote || undefined,
      });
      setEmergency(res.emergency);
      setVerifyNote('');
      toast.success('Emergency request verified');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus, note = '') => {
    setActionBusy(true);
    try {
      const res = await emergencyApi.updateStatus(id, {
        status: nextStatus,
        note: note || undefined,
      });
      setEmergency(res.emergency);
      toast.success(`Status updated to ${formatEnum(nextStatus)}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      const res = await emergencyApi.reject(id, { reason: rejectReason });
      setEmergency(res.emergency);
      setRejectModalOpen(false);
      setRejectReason('');
      toast.success('Emergency request rejected');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handlePriorityUpdate = async () => {
    setActionBusy(true);
    try {
      const res = await emergencyApi.updatePriority(id, {
        priority: selectedPriority,
      });
      setEmergency(res.emergency);
      toast.success(`Priority set to ${selectedPriority}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setActionBusy(true);
    try {
      const res = await emergencyApi.addNote(id, { text: noteText.trim() });
      setEmergency(res.emergency);
      setNoteText('');
      toast.success('Operator note added');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const coords = emergency?.location?.coordinates || [76.9558, 11.0168];
  const canVerify = ['SUBMITTED', 'UNDER_REVIEW'].includes(emergency?.status);
  const canReject = ['SUBMITTED', 'UNDER_REVIEW', 'VERIFIED'].includes(
    emergency?.status
  );

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/admin/emergencies"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Queue
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 animate-pulse space-y-4">
            <div className="h-6 bg-slate-100 rounded w-1/3" />
            <div className="h-40 bg-slate-100 rounded" />
          </div>
        ) : error ? (
          <div className="bg-white rounded-xl border border-red-200 p-6 text-sm text-red-700">
            {error}
          </div>
        ) : (
          emergency && (
            <>
              {/* Title Header */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {emergency.requestId}
                    </span>
                    <StatusBadge status={emergency.status} />
                    <PriorityBadge priority={emergency.priority} />
                  </div>
                  <h1 className="mt-2 text-2xl font-bold text-slate-900">
                    {formatEnum(emergency.category)} — {emergency.district}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Reported on {formatDateTime(emergency.createdAt)}
                  </p>
                </div>

                {emergency.status === 'VERIFIED' && (
                  <Link
                    to={`/admin/assignments?emergencyId=${emergency._id}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 shadow-sm"
                  >
                    <GitMerge className="w-4 h-4" />
                    Assign Resources
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Main Left Column */}
                <div className="lg:col-span-8 space-y-5">
                  {/* Incident & Citizen Details */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                    <h2 className="text-sm font-bold text-slate-900">
                      Incident &amp; Citizen Details
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-slate-50 rounded-lg p-3.5 border border-slate-100">
                      <div>
                        <p className="text-slate-500">Reported By</p>
                        <p className="font-semibold text-slate-900 mt-0.5">
                          {emergency.reportedBy?.name || '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Contact Phone</p>
                        <p className="font-semibold text-slate-900 mt-0.5">
                          {emergency.contactPhone}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Email</p>
                        <p className="font-semibold text-slate-900 mt-0.5 truncate">
                          {emergency.reportedBy?.email || '—'}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed">
                      {emergency.description}
                    </p>

                    {emergency.rejectionReason && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                        <strong>Rejection Reason:</strong>{' '}
                        {emergency.rejectionReason}
                      </div>
                    )}
                  </div>

                  {/* Location */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        Incident Location ({emergency.district})
                      </h2>
                      <span className="font-mono text-xs text-slate-500">
                        {coords[1]}, {coords[0]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {emergency.address}
                      {emergency.landmark ? ` • Near ${emergency.landmark}` : ''}
                    </p>
                    <MapPanel
                      center={[coords[1], coords[0]]}
                      zoom={14}
                      height="h-60"
                      simulatedBadge={emergency.isLocationSimulated}
                      markers={[
                        {
                          id: emergency._id,
                          type: 'emergency',
                          lat: coords[1],
                          lng: coords[0],
                          label: emergency.requestId,
                          sublabel: emergency.address,
                          simulated: emergency.isLocationSimulated,
                        },
                      ]}
                    />
                  </div>

                  {/* Related Attachments */}
                  {emergency.attachments?.length > 0 && (
                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                      <h2 className="text-sm font-bold text-slate-900">
                        Related Attachments ({emergency.attachments.length})
                      </h2>
                      <div className="flex flex-wrap gap-2.5">
                        {emergency.attachments.map((att) => (
                          <a
                            key={att._id || att.filename}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-brand-700"
                          >
                            <FileText className="w-4 h-4" />
                            <span>{att.originalName}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Timeline */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                    <h2 className="text-sm font-bold text-slate-900">
                      Emergency Activity Timeline
                    </h2>
                    <Timeline
                      currentStatus={emergency.status}
                      entries={emergency.timeline || []}
                      showStepper
                    />
                  </div>

                  {/* Internal Operator Notes */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                    <h2 className="text-sm font-bold text-slate-900">
                      Internal Operator Notes
                    </h2>
                    <div className="space-y-2.5">
                      {emergency.operatorNotes?.length ? (
                        emergency.operatorNotes.map((n, idx) => (
                          <div
                            key={n._id || idx}
                            className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between text-slate-500">
                              <span className="font-semibold text-slate-800">
                                {n.by?.name || 'Operator'}
                              </span>
                              <span>{formatDateTime(n.at)}</span>
                            </div>
                            <p className="mt-1 text-slate-700">{n.text}</p>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-500">
                          No internal operator notes added yet.
                        </p>
                      )}
                    </div>

                    <form onSubmit={handleAddNote} className="space-y-2 pt-2">
                      <textarea
                        rows={2}
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add internal coordination note (not visible to citizens)..."
                        aria-label="Internal operator note"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:border-brand-500"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy || !noteText.trim()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-50"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        Add Operator Note
                      </button>
                    </form>
                  </div>
                </div>

                {/* Right Control Sidebar */}
                <div className="lg:col-span-4 space-y-5">
                  {/* Verification Card */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      Request Verification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Human operator verifies incident authenticity before
                      dispatching units.
                    </p>

                    {canVerify && (
                      <div className="space-y-2.5">
                        <textarea
                          rows={2}
                          value={verifyNote}
                          onChange={(e) => setVerifyNote(e.target.value)}
                          placeholder="Verification remark (optional)"
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                        />
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleVerify}
                          className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Verify Request
                        </button>
                        {emergency.status === 'SUBMITTED' && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() =>
                              handleStatusChange(
                                'UNDER_REVIEW',
                                'Operator opened incident for review'
                              )
                            }
                            className="w-full py-2 px-4 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          >
                            Mark Under Review
                          </button>
                        )}
                      </div>
                    )}

                    {emergency.status === 'IN_PROGRESS' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          handleStatusChange(
                            'RESOLVED',
                            'Incident resolved and closed by operator'
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Incident Resolved
                      </button>
                    )}

                    {emergency.status === 'RESOURCE_ASSIGNED' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          handleStatusChange(
                            'IN_PROGRESS',
                            'Response marked in progress'
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
                      >
                        Mark Response In Progress
                      </button>
                    )}

                    {canReject && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setRejectModalOpen(true)}
                        className="w-full py-2 px-4 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 inline-flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject Request
                      </button>
                    )}

                    {!canVerify && !canReject && emergency.status !== 'IN_PROGRESS' && emergency.status !== 'RESOURCE_ASSIGNED' && (
                      <p className="text-xs text-slate-500">
                        Incident is in terminal state{' '}
                        <strong>{formatEnum(emergency.status)}</strong>.
                      </p>
                    )}
                  </div>

                  {/* Priority Management */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <h2 className="text-sm font-bold text-slate-900">
                      Priority Management
                    </h2>
                    <div className="grid grid-cols-2 gap-2">
                      {PRIORITY_LEVELS.map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setSelectedPriority(level)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                            selectedPriority === level
                              ? 'bg-navy-900 text-white border-navy-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {formatEnum(level)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handlePriorityUpdate}
                      className="w-full py-2 px-4 rounded-lg text-xs font-semibold border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800"
                    >
                      Update Priority
                    </button>
                  </div>

                  {/* Resource Assignment Summary */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">
                        Resource Assignment Summary
                      </h2>
                    </div>
                    {assignments.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No ambulance or hospital assigned yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {assignments.map((a) => (
                          <div
                            key={a._id}
                            className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900">
                                {a.ambulance?.unitId || 'Ambulance'}
                              </span>
                              <StatusBadge status={a.assignmentStatus} />
                            </div>
                            {a.hospital && (
                              <div className="flex items-center justify-between text-slate-600">
                                <span className="truncate pr-2">
                                  {a.hospital.name}
                                </span>
                                <StatusBadge status={a.referralStatus} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {emergency.status === 'VERIFIED' && (
                      <Link
                        to={`/admin/assignments?emergencyId=${emergency._id}`}
                        className="block w-full text-center py-2 px-3 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
                      >
                        Go to Resource Assignment
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </>
          )
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Emergency Request"
        subtitle="Provide a clear reason for closing this report."
        footer={
          <>
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reject-emergency-form"
              disabled={actionBusy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700"
            >
              Confirm Rejection
            </button>
          </>
        }
      >
        <form id="reject-emergency-form" onSubmit={handleReject}>
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g., Duplicate report of RG-2026-000001 or invalid submission"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
          />
        </form>
      </Modal>
    </DashboardLayout>
  );
}
