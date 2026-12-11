import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import Modal from '../../components/Modal';
import FormField from '../../components/FormField';
import { volunteerApi } from '../../api/volunteerApi';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import {
  VOLUNTEER_SKILLS,
  formatDateTime,
  formatEnum,
} from '../../utils/constants';

export default function AdminVolunteersPage() {
  const toast = useToast();
  const { subscribe } = useSocket();

  const [volunteers, setVolunteers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    locationAddress: 'Coimbatore',
    requiredSkills: ['FIRST_AID'],
    assignedTo: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [volRes, taskRes] = await Promise.all([
        volunteerApi.list({ limit: 50 }),
        volunteerApi.listTasks({ limit: 30 }),
      ]);
      setVolunteers(volRes.items || []);
      setTasks(taskRes.items || []);
    } catch (err) {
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

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await volunteerApi.createTask({
        ...taskForm,
        assignedTo: taskForm.assignedTo || null,
      });
      toast.success('Volunteer task created');
      setCreateOpen(false);
      setTaskForm({
        title: '',
        description: '',
        locationAddress: 'Coimbatore',
        requiredSkills: ['FIRST_AID'],
        assignedTo: '',
      });
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const volunteerColumns = [
    {
      key: 'user',
      header: 'Volunteer',
      render: (row) => (
        <div className="text-xs">
          <p className="font-bold text-slate-900">{row.user?.name || '—'}</p>
          <p className="text-slate-500">{row.user?.phone}</p>
        </div>
      ),
    },
    {
      key: 'serviceArea',
      header: 'Service Area',
      render: (row) => (
        <span className="text-xs text-slate-700">{row.serviceArea}</span>
      ),
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.skills || []).map((sk) => (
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
      key: 'isAvailable',
      header: 'Availability',
      render: (row) => (
        <StatusBadge status={row.isAvailable ? 'AVAILABLE' : 'INACTIVE'} />
      ),
    },
  ];

  const taskColumns = [
    {
      key: 'title',
      header: 'Task Title',
      render: (row) => (
        <div className="text-xs">
          <p className="font-bold text-slate-900">{row.title}</p>
          <p className="text-slate-500">{row.locationAddress}</p>
        </div>
      ),
    },
    {
      key: 'assignedTo',
      header: 'Assigned Volunteer',
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.assignedTo?.user?.name || 'Open Pool'}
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
      header: 'Created',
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
            <h1 className="text-2xl font-bold text-slate-900">
              Volunteers &amp; Tasks
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Coordinate verified community volunteers and dispatch field tasks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
          >
            <Plus className="w-4 h-4" />
            Create Volunteer Task
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Volunteer Tasks
            </h2>
          </div>
          <DataTable columns={taskColumns} data={tasks} loading={loading} />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
          <div className="px-4 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Registered Volunteers
            </h2>
          </div>
          <DataTable
            columns={volunteerColumns}
            data={volunteers}
            loading={loading}
          />
        </div>
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Volunteer Task"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-vol-task"
              disabled={busy}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-brand-600 text-white"
            >
              Create Task
            </button>
          </>
        }
      >
        <form id="create-vol-task" onSubmit={handleCreateTask} className="space-y-3">
          <FormField label="Task Title" htmlFor="vt-title" required>
            <input
              id="vt-title"
              required
              value={taskForm.title}
              onChange={(e) =>
                setTaskForm({ ...taskForm, title: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
          <FormField label="Description" htmlFor="vt-desc" required>
            <textarea
              id="vt-desc"
              rows={3}
              required
              value={taskForm.description}
              onChange={(e) =>
                setTaskForm({ ...taskForm, description: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
          <FormField label="Location Address" htmlFor="vt-addr">
            <input
              id="vt-addr"
              value={taskForm.locationAddress}
              onChange={(e) =>
                setTaskForm({ ...taskForm, locationAddress: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            />
          </FormField>
          <FormField label="Assign Directly (Optional)" htmlFor="vt-assign">
            <select
              id="vt-assign"
              value={taskForm.assignedTo}
              onChange={(e) =>
                setTaskForm({ ...taskForm, assignedTo: e.target.value })
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
            >
              <option value="">Open Pool (Any Eligible Volunteer)</option>
              {volunteers
                .filter((v) => v.verificationStatus === 'VERIFIED')
                .map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.user?.name} ({v.serviceArea})
                  </option>
                ))}
            </select>
          </FormField>
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700">
              Required Skills
            </span>
            <div className="flex flex-wrap gap-1.5">
              {VOLUNTEER_SKILLS.map((sk) => (
                <button
                  key={sk.value}
                  type="button"
                  onClick={() =>
                    setTaskForm((prev) => ({
                      ...prev,
                      requiredSkills: prev.requiredSkills.includes(sk.value)
                        ? prev.requiredSkills.filter((s) => s !== sk.value)
                        : [...prev.requiredSkills, sk.value],
                    }))
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                    taskForm.requiredSkills.includes(sk.value)
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {sk.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
