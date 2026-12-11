import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, MapPin, Phone } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import Timeline from '../../components/Timeline';
import MapPanel from '../../components/MapPanel';
import { emergencyApi } from '../../api/emergencyApi';
import { useSocket } from '../../context/SocketContext';
import { formatDateTime, formatEnum } from '../../utils/constants';

export default function CitizenRequestDetailPage() {
  const { id } = useParams();
  const [emergency, setEmergency] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { subscribe, joinEmergencyRoom, leaveEmergencyRoom } = useSocket();

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await emergencyApi.getById(id);
      setEmergency(data.emergency);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
    joinEmergencyRoom(id);
    const unsub = subscribe('emergency:updated', (updated) => {
      if (String(updated._id) === String(id)) {
        setEmergency(updated);
      }
    });
    return () => {
      leaveEmergencyRoom(id);
      unsub();
    };
  }, [id, loadDetail, joinEmergencyRoom, leaveEmergencyRoom, subscribe]);

  const coords = emergency?.location?.coordinates || [76.9558, 11.0168];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/citizen/requests"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to My Requests
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 animate-pulse space-y-4">
            <div className="h-6 bg-slate-100 rounded w-1/3" />
            <div className="h-24 bg-slate-100 rounded" />
          </div>
        ) : error ? (
          <div className="bg-white rounded-xl border border-red-200 p-6 text-sm text-red-700">
            {error}
          </div>
        ) : (
          emergency && (
            <>
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                      {emergency.requestId}
                    </span>
                    <StatusBadge status={emergency.status} />
                    <PriorityBadge priority={emergency.priority} />
                  </div>
                  <h1 className="mt-2 text-xl font-bold text-slate-900">
                    {formatEnum(emergency.category)} — {emergency.district}
                  </h1>
                  <p className="mt-1 text-xs text-slate-500">
                    Submitted on {formatDateTime(emergency.createdAt)}
                  </p>
                </div>
              </div>

              {/* 6-step citizen lifecycle tracking */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                <h2 className="text-sm font-bold text-slate-900">
                  Live Response Tracking
                </h2>
                <Timeline
                  currentStatus={emergency.status}
                  entries={emergency.timeline || []}
                  showStepper
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <h2 className="text-sm font-bold text-slate-900">
                    Submitted Details
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {emergency.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-700">Address</p>
                        <p className="text-slate-600">{emergency.address}</p>
                        {emergency.landmark && (
                          <p className="text-slate-400">
                            Landmark: {emergency.landmark}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-700">
                          Contact Phone
                        </p>
                        <p className="text-slate-600">
                          {emergency.contactPhone}
                        </p>
                      </div>
                    </div>
                  </div>

                  {emergency.attachments?.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <p className="text-xs font-semibold text-slate-700">
                        Attachments ({emergency.attachments.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {emergency.attachments.map((att) => (
                          <a
                            key={att._id || att.filename}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-brand-700 hover:bg-slate-100"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {att.originalName}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5">
                  <MapPanel
                    title="Incident Location"
                    center={[coords[1], coords[0]]}
                    zoom={14}
                    height="h-64"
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
              </div>
            </>
          )
        )}
      </div>
    </DashboardLayout>
  );
}
