import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircleIcon, CheckIcon, InfoIcon, XIcon } from "lucide-react";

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

/** Styles Nina par ton : sauge = succès, bordeaux = erreur, crème = information. */
const TONE_STYLES: Record<ToastTone, { card: string; badge: string; Icon: typeof CheckIcon }> = {
  success: { card: "bg-nina-sage-bg text-nina-sage-ink", badge: "bg-nina-sage text-nina-card", Icon: CheckIcon },
  error: { card: "bg-nina-bordeaux text-nina-card", badge: "bg-nina-card text-nina-bordeaux", Icon: AlertCircleIcon },
  info: { card: "bg-nina-card text-nina-ink", badge: "bg-nina-bordeaux text-nina-card", Icon: InfoIcon },
};

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastDescriptor;
  onDismiss: (id: string) => void;
}): JSX.Element {
  const { card, badge, Icon } = TONE_STYLES[toast.tone];

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      data-testid={`toast-${toast.tone}`}
      className={`nina-toast pointer-events-auto flex items-center gap-3 rounded-[24px] py-3 pl-3 pr-2.5 font-figtree shadow-[0_20px_40px_-18px_rgba(32,30,29,0.45)] ${card}`}
    >
      <span aria-hidden="true" className={`nina-toast-badge grid h-8 w-8 shrink-0 place-items-center rounded-full ${badge}`}>
        <Icon className="h-[17px] w-[17px]" strokeWidth={3} />
      </span>
      <p className="m-0 flex-1 text-[14px] font-bold leading-snug">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Fermer la notification"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-current opacity-60 transition hover:bg-black/5 hover:opacity-100"
      >
        <XIcon className="h-4 w-4" strokeWidth={2.75} />
      </button>
    </div>
  );
}
