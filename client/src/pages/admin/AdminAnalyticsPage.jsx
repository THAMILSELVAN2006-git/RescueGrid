import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Download, Package } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import KpiCard from '../../components/KpiCard';
import { analyticsApi } from '../../api/analyticsApi';
import { useToast } from '../../context/ToastContext';
import { formatEnum } from '../../utils/constants';

const CHART_COLORS = ['#2563EB', '#EF4444', '#10B981', '#F59E0B', '#6366F1', '#64748B'];

export default function AdminAnalyticsPage() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [byDistrict, setByDistrict] = useState([]);
  const [byCategory, setByCategory] = useState([]);
  const [assignStats, setAssignStats] = useState(null);
  const [resourceStats, setResourceStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, distRes, catRes, asRes, resUtil] = await Promise.all([
        analyticsApi.summary(),
        analyticsApi.byDistrict(),
        analyticsApi.byCategory(),
        analyticsApi.assignmentStatus(),
        analyticsApi.resourceUtilization(),
      ]);
      setSummary(sumRes.summary);
      setByDistrict(distRes.items || []);
      setByCategory(
        (catRes.items || []).map((c) => ({
          ...c,
          label: formatEnum(c.category),
        }))
      );
      setAssignStats(asRes);
      setResourceStats(resUtil);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await analyticsApi.exportCsvBlob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rescuegrid-emergencies-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('CSV report downloaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Analytics &amp; Operational Reports
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live MongoDB aggregations across districts, incident categories,
              assignments, and supplies.
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-navy-900 text-white hover:bg-navy-800 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Exporting...' : 'Export Emergencies CSV'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Incidents"
            value={summary?.totalEmergencies ?? '—'}
            icon={Activity}
            accent="blue"
            simulated
          />
          <KpiCard
            label="Resolved Incidents"
            value={summary?.resolvedEmergencies ?? '—'}
            icon={CheckCircle2}
            accent="green"
            simulated
          />
          <KpiCard
            label="Stale Hospitals"
            value={summary?.staleHospitals ?? '—'}
            icon={AlertTriangle}
            accent="amber"
            simulated
          />
          <KpiCard
            label="Low / Out Stock SKUs"
            value={
              summary
                ? (summary.lowStockCount || 0) + (summary.outOfStockCount || 0)
                : '—'
            }
            icon={Package}
            accent="red"
            simulated
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
            <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Emergencies by Category */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">
                Emergencies by Category
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Total" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="criticalCount" name="Critical" fill="#DC2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Emergencies by District */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">
                Emergencies by District
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byDistrict}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="total" name="Total" fill="#0F172A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="active" name="Active" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Ambulance Fleet Status */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">
                Ambulance Fleet Breakdown
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={(assignStats?.ambulances || []).map((a) => ({
                        name: formatEnum(a.status),
                        value: a.count,
                      }))}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {(assignStats?.ambulances || []).map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Distributed Resources */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">
                Top Distributed Supplies
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={resourceStats?.topDistributed || []}
                    layout="vertical"
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={140}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="distributedQuantity"
                      name="Units Distributed"
                      fill="#2563EB"
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
