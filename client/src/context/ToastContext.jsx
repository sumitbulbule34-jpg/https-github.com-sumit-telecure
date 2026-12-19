import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addNotification = useCallback((item) => {
    const entry = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: item.title || 'Update',
      message: item.message || '',
      type: item.type || 'info',
      read: false,
      createdAt: new Date().toISOString()
    };
    setNotifications((prev) => [entry, ...prev].slice(0, 20));
  }, []);

  const pushToast = useCallback(
    ({ title, message, type = 'info', duration = 4500, recordNotification = true }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      if (recordNotification) {
        addNotification({ title, message, type });
      }
      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
    },
    [addNotification, dismissToast]
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <ToastContext.Provider
      value={{
        pushToast,
        addNotification,
        notifications,
        unreadCount,
        markAllRead,
        clearNotifications
      }}
    >
      {children}
      {/* Toast Viewport */}
      <div
        aria-live="polite"
        className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((t) => {
          const styles =
            t.type === 'error'
              ? 'border-red-200 bg-white text-slate-900'
              : t.type === 'success'
              ? 'border-emerald-200 bg-white text-slate-900'
              : t.type === 'warning'
              ? 'border-amber-300 bg-amber-50 text-slate-900'
              : 'border-slate-200 bg-white text-slate-900';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-lg border shadow-lg p-3.5 flex items-start gap-3 transition-all duration-200 ${styles}`}
            >
              {t.type === 'error' ? (
                <ShieldAlert className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              ) : t.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
              ) : (
                <Info className="w-5 h-5 text-[#0F4C5C] shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                {t.title && <div className="text-sm font-semibold text-slate-900">{t.title}</div>}
                {t.message && <div className="text-xs text-slate-600 mt-0.5">{t.message}</div>}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
