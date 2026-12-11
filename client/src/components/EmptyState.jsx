import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon = Inbox,
  title = 'No records found',
  description = 'There are no matching records to display right now.',
  action = null,
}) {
  const IconComponent = icon;
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <IconComponent className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-xs text-slate-500 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
