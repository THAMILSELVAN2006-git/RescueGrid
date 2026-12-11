/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = 'info', title, message, duration = 4500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (message, title = 'Success') =>
      addToast({ type: 'success', title, message }),
    error: (message, title = 'Error') =>
      addToast({ type: 'error', title, message, duration: 6000 }),
    warning: (message, title = 'Warning') =>
      addToast({ type: 'warning', title, message }),
    info: (message, title = 'Notice') =>
      addToast({ type: 'info', title, message }),
  };

  return (
    <ToastContext.Provider value={{ toast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => removeToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onClose }) {
  const styles = {
    success: {
      wrap: 'bg-white border-emerald-200 text-slate-900',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
    },
    error: {
      wrap: 'bg-white border-red-200 text-slate-900',
      icon: <XCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
    warning: {
      wrap: 'bg-white border-amber-200 text-slate-900',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
    },
    info: {
      wrap: 'bg-white border-blue-200 text-slate-900',
      icon: <Info className="w-5 h-5 text-brand-600 shrink-0" />,
    },
  };

  const current = styles[toast.type] || styles.info;

  return (
    <div
      role="alert"
      className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg ${current.wrap}`}
    >
      {current.icon}
      <div className="flex-1 min-w-0">
        {toast.title && (
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {toast.title}
          </p>
        )}
        <p className="text-sm font-medium text-slate-800 break-words">
          {toast.message}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.toast;
}
