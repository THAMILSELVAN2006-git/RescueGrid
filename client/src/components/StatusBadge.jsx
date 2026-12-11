import { formatEnum } from '../utils/constants';

const STATUS_STYLES = {
  // Green
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACCEPTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // Amber
  SUBMITTED: 'bg-amber-50 text-amber-700 border-amber-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  ASSIGNED: 'bg-amber-50 text-amber-700 border-amber-200',
  LOW: 'bg-amber-50 text-amber-700 border-amber-200',

  // Blue
  RESOURCE_ASSIGNED: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
  EN_ROUTE: 'bg-blue-50 text-blue-700 border-blue-200',
  ON_SCENE: 'bg-indigo-50 text-indigo-700 border-indigo-200',

  // Red / Slate
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  DECLINED: 'bg-red-50 text-red-700 border-red-200',
  OUT: 'bg-red-50 text-red-700 border-red-200',
  OUT_OF_SERVICE: 'bg-red-50 text-red-700 border-red-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatusBadge({ status, className = '' }) {
  const key = String(status || '').toUpperCase();
  const style =
    STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      {formatEnum(status)}
    </span>
  );
}
