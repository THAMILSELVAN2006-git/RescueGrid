export default function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'blue',
  simulated = false,
}) {
  const accents = {
    blue: 'bg-blue-50 text-brand-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
            {simulated && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                Demo
              </span>
            )}
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">
            {value}
          </p>
          {subtext && (
            <p className="mt-1 text-xs text-slate-500 truncate">{subtext}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              accents[accent] || accents.blue
            }`}
          >
            <Icon className="w-4.5 h-4.5" />
          </div>
        )}
      </div>
    </div>
  );
}
