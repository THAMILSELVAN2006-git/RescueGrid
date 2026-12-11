import { AlertTriangle } from 'lucide-react';

export default function DisclaimerBanner({ compact = false }) {
  if (compact) {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3.5 py-2.5 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          <strong>Prototype Notice:</strong> RescueGrid is a coordination
          prototype (Tamil Nadu / Coimbatore demo), <strong>NOT</strong> a
          replacement for India&apos;s <strong>112</strong> or an official
          ambulance dispatch service.
        </span>
      </div>
    );
  }

  return (
    <div className="bg-navy-900 text-slate-100 border-b border-navy-700 px-4 py-2 text-xs">
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
        <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
        <span>
          <strong>Simulation Prototype (Tamil Nadu Demo Only):</strong> Not an
          official emergency dispatch service. For immediate life-threatening
          emergencies in India, dial <strong>112</strong>.
        </span>
      </div>
    </div>
  );
}
