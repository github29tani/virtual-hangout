import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastMessage['type']) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => undefined });

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="assertive"
        className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 w-full max-w-sm"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={`flex items-start gap-3 rounded-card p-4 shadow-lg text-sm text-text-main transition-all
              ${t.type === 'success' ? 'bg-success/20 border border-success/30' : ''}
              ${t.type === 'error' ? 'bg-error/20 border border-error/30' : ''}
              ${t.type === 'info' ? 'bg-primary/20 border border-primary/30' : ''}
            `}
          >
            {t.type === 'success' && <CheckCircle size={16} className="mt-0.5 text-success shrink-0" />}
            {t.type === 'error' && <AlertCircle size={16} className="mt-0.5 text-error shrink-0" />}
            {t.type === 'info' && <Info size={16} className="mt-0.5 text-primary shrink-0" />}
            <span className="flex-1">{t.message}</span>
            <button
              onClick={() => dismiss(t.id)}
              className="shrink-0 text-text-muted hover:text-text-main transition-colors"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
