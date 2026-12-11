import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Play, ShieldCheck, Users } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import KpiCard from '../../components/KpiCard';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import { volunteerApi } from '../../api/volunteerApi';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import { VOLUNTEER_SKILLS, formatDateTime, formatEnum } from '../../utils/constants';

export default function VolunteerDashboardPage() {
  const toast = useToast();
  const { subscribe } = useSocket();

  const [profile, setProfile] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [skills, setSkills] = useState([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [serviceArea, setServiceArea] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meRes, taskRes] = await Promise.all([
        volunteerApi.me(),
        volunteerApi.listTasks({ limit: 30 }),
      ]);
      setProfile(meRes.volunteer);
      setSkills(meRes.volunteer.skills || []);
      setIsAvailable(Boolean(meRes.volunteer.isAvailable));
      setServiceArea(meRes.volunteer.serviceArea || '');
      setTasks(taskRes.items || []);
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
    const u1 = subscribe('volunteerTask:created', loadData);
    const u2 = subscribe('volunteerTask:updated', loadData);
    return () => {
      u1();
      u2();
    };
  }, [subscribe, loadData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await volunteerApi.updateMe({
        skills,
        isAvailable,
        serviceArea,
      });
      setProfile(res.volunteer);
      toast.success('Volunteer profile & availability saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleTaskStatus = async (taskId, nextStatus) => {
    setBusy(true);
    try {
      await volunteerApi.updateTaskStatus(taskId, { status: nextStatus });
      toast.success(`Task marked ${formatEnum(nextStatus)}`);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openCount = tasks.filter((t) => t.status === 'AVAILABLE').length;
  const activeCount = tasks.filter((t) =>
    ['ACCEPTED', 'IN_PROGRESS'].includes(t.status)
  ).length;
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;

  const columns = [
    {
      key: 'title',
      header: 'Task',
      render: (row) => (
        <div className="max-w-xs">
          <p className="text-xs font-bold text-slate-900">{row.title}</p>
          <p className="text-[11px] text-slate-500 truncate">
            {row.locationAddress || row.district}
          </p>
        </div>
      ),
    },
    {
      key: 'requiredSkills',
      header: 'Required Skills',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.requiredSkills || []).map((sk) => (
            <span
              key={sk}
              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold"
            >
              {formatEnum(sk)}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'relatedEmergency',
      header: 'Incident',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-brand-700">
          {row.relatedEmergency?.requestId || 'General'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'createdAt',
      header: 'Posted',
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          {row.status === 'AVAILABLE' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTaskStatus(row._id, 'ACCEPTED')}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
            >
              Accept Task
            </button>
          )}
          {row.status === 'ACCEPTED' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTaskStatus(row._id, 'IN_PROGRESS')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
            >
              <Play className="w-3 h-3" />
              Start
            </button>
          )}
          {row.status === 'IN_PROGRESS' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTaskStatus(row._id, 'COMPLETED')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3 h-3" />
              Complete
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Profile & Skills Header Card */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-600 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900">
                    Volunteer Coordination Portal
                  </h1>
                  {profile && (
                    <StatusBadge status={profile.verificationStatus} />
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Manage verified skills, service area, and active response
                  tasks.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Available for Tasks
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-4">
              <label
                htmlFor="vol-service-area"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Service Area
              </label>
              <input
                id="vol-service-area"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <div className="md:col-span-6">
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Verified Skills
              </span>
              <div className="flex flex-wrap gap-1.5">
                {VOLUNTEER_SKILLS.map((sk) => {
                  const active = skills.includes(sk.value);
                  return (
                    <button
                      key={sk.value}
                      type="button"
                      onClick={() =>
                        setSkills((prev) =>
                          prev.includes(sk.value)
                            ? prev.filter((s) => s !== sk.value)
                            : [...prev, sk.value]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        active
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {sk.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-navy-900 text-white hover:bg-navy-800"
              >
                Save Profile
              </button>
            </div>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            label="Open Tasks Available"
            value={openCount}
            icon={ShieldCheck}
            accent="blue"
          />
          <KpiCard
            label="My Active Tasks"
            value={activeCount}
            icon={Play}
            accent="amber"
          />
          <KpiCard
            label="Completed Tasks"
            value={completedCount}
            icon={CheckCircle2}
            accent="green"
          />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Your Available &amp; Assigned Tasks
            </h2>
          </div>
          <DataTable
            columns={columns}
            data={tasks}
            loading={loading}
            error={error}
            onRetry={loadData}
            emptyTitle="No volunteer tasks available"
            emptyDescription="Open tasks and tasks assigned to you will appear here."
          />
        </div>
      </div>
    </DashboardLayout>
  );
}
