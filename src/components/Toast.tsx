import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

export type ToastTone = "success" | "error" | "info";

export interface ToastDescriptor {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toasts: ToastDescriptor[];
  pushToast: (input: { message: string; tone?: ToastTone; durationMs?: number }) => string;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION_MS = 4000;

/**
 * Fournisseur de toasts globaux affichés en bas à droite de la fenêtre.
 *
 * @param {object} props              Propriétés du composant.
 * @param {ReactNode} props.children  Arbre React rendu sous le provider.
 * @returns {JSX.Element} Provider + zone de rendu des toasts.
 * @example
 * <ToastProvider><App /></ToastProvider>
 */
export function ToastProvider({ children }: { children: ReactNode }): JSX.Element {
  const [toasts, setToasts] = useState<ToastDescriptor[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback<ToastContextValue["pushToast"]>(
    ({ message, tone = "info", durationMs = DEFAULT_DURATION_MS }) => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setToasts((current) => [...current, { id, message, tone }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, pushToast, dismissToast }),
    [toasts, pushToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

/**
 * Accès au système de toasts. À utiliser dans n'importe quel composant sous `ToastProvider`.
 *
 * @returns {ToastContextValue} Méthodes `pushToast` et `dismissToast` + liste courante.
 * @throws {Error} Si appelé hors d'un `ToastProvider`.
 * @example
 * const { pushToast } = useToast();
 * pushToast({ message: "Mail envoyé", tone: "success" });
 */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast doit être appelé sous <ToastProvider>");
  }
  return context;
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastDescriptor[];
  onDismiss: (id: string) => void;
}): JSX.Element | null {
  if (toasts.length === 0) return null;
  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 sm:bottom-6 sm:right-6"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastDescriptor;
  onDismiss: (id: string) => void;
}): JSX.Element {
  const toneStyles =
    toast.tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : toast.tone === "error"
        ? "border-rose-200 bg-rose-50 text-rose-800"
        : "border-slate-200 bg-white text-slate-800";

  const icon =
    toast.tone === "success" ? "✓" : toast.tone === "error" ? "!" : "i";

  const iconBg =
    toast.tone === "success"
      ? "bg-emerald-200 text-emerald-800"
      : toast.tone === "error"
        ? "bg-rose-200 text-rose-800"
        : "bg-slate-200 text-slate-700";

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      data-testid={`toast-${toast.tone}`}
      className={`pointer-events-auto flex items-start gap-2.5 rounded-[14px] border px-3 py-2.5 shadow-[0_18px_40px_rgba(15,15,18,0.18)] backdrop-blur ${toneStyles}`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${iconBg}`}
      >
        {icon}
      </span>
      <p className="flex-1 text-[12px] leading-5">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Fermer la notification"
        className="ml-1 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-current/60 transition hover:bg-black/5"
      >
        ×
      </button>
    </div>
  );
}
