const PRIORITY_STYLES = {
  CRITICAL: 'bg-red-50 text-red-700 border-red-200',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  LOW: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function PriorityBadge({ priority }) {
  const key = String(priority || 'MEDIUM').toUpperCase();
  const style = PRIORITY_STYLES[key] || PRIORITY_STYLES.MEDIUM;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          key === 'CRITICAL'
            ? 'bg-red-600'
            : key === 'HIGH'
              ? 'bg-orange-500'
              : key === 'MEDIUM'
                ? 'bg-amber-500'
                : 'bg-emerald-500'
        }`}
      />
      {key.charAt(0) + key.slice(1).toLowerCase()}
    </span>
  );
}
