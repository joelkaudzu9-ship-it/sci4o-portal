"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Info, LoaderCircle, X } from "lucide-react";

type ToastKind = "success" | "error" | "info" | "loading";
type ToastInput = { title: string; description?: string; kind?: ToastKind; duration?: number };
type ToastItem = ToastInput & { id: number };
type ToastContextValue = {
  toast: (input: ToastInput) => number;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  loading: LoaderCircle,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const item: ToastItem = { kind: "info", duration: 4200, ...input, id };
    setItems((current) => [...current.slice(-3), item]);
    if (item.kind !== "loading" && item.duration !== 0) {
      window.setTimeout(() => {
        setItems((current) => current.filter((entry) => entry.id !== id));
      }, item.duration);
    }
    return id;
  }, []);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions removals">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const Icon = icons[item.kind || "info"];
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: -14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className={`toast toast-${item.kind || "info"}`}
                role={item.kind === "error" ? "alert" : "status"}
              >
                <span className="toast-icon"><Icon size={19} className={item.kind === "loading" ? "animate-spin" : ""} /></span>
                <span className="toast-copy">
                  <strong>{item.title}</strong>
                  {item.description && <small>{item.description}</small>}
                </span>
                <button className="toast-close" onClick={() => dismiss(item.id)} aria-label="Dismiss notification"><X size={16} /></button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
