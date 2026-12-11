import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatDateTime, formatEnum } from '../utils/constants';

const LIFECYCLE_STEPS = [
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'UNDER_REVIEW', label: 'Under Review' },
  { key: 'VERIFIED', label: 'Verified' },
  { key: 'RESOURCE_ASSIGNED', label: 'Resource Assigned' },
  { key: 'IN_PROGRESS', label: 'Response in Progress' },
  { key: 'RESOLVED', label: 'Resolved' },
];

export default function Timeline({ currentStatus, entries = [], showStepper = true }) {
  const isRejected = currentStatus === 'REJECTED';
  const currentIdx = LIFECYCLE_STEPS.findIndex((s) => s.key === currentStatus);

  const entryMap = new Map();
  entries.forEach((entry) => {
    entryMap.set(entry.status, entry);
  });

  return (
    <div className="space-y-4">
      {showStepper && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {LIFECYCLE_STEPS.map((step, index) => {
            const entry = entryMap.get(step.key);
            const reached =
              !isRejected &&
              (currentIdx >= index || Boolean(entry));
            const isCurrent = !isRejected && currentStatus === step.key;

            return (
              <div
                key={step.key}
                className={`rounded-lg border p-3 transition-colors ${
                  isCurrent
                    ? 'border-brand-500 bg-blue-50/70'
                    : reached
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-slate-500">
                    Step {index + 1}
                  </span>
                  {reached ? (
                    <CheckCircle2
                      className={`w-4 h-4 ${
                        isCurrent ? 'text-brand-600' : 'text-emerald-600'
                      }`}
                    />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900">
                  {step.label}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {entry?.at ? formatDateTime(entry.at) : 'Pending'}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {isRejected && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>This emergency request was rejected and closed.</span>
        </div>
      )}

      {entries.length > 0 && (
        <ol className="relative border-l border-slate-200 ml-2.5 space-y-3 pl-5 py-1">
          {[...entries].reverse().map((item, idx) => (
            <li key={item._id || `${item.status}-${idx}`} className="relative">
              <span className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-brand-600 ring-4 ring-white" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {formatEnum(item.status)}
                </span>
                <span className="text-[11px] text-slate-500">
                  {formatDateTime(item.at)}
                </span>
              </div>
              {item.note && (
                <p className="mt-0.5 text-xs text-slate-600">{item.note}</p>
              )}
              {item.by?.name && (
                <p className="mt-0.5 text-[11px] text-slate-400">
                  By {item.by.name}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
