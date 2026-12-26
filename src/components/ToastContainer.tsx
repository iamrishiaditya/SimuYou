"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Info, Sparkles, X } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";

export function ToastContainer() {
  const { toasts, dismissToast } = useDaycare();

  return (
    <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 items-center pointer-events-none px-4 w-full max-w-md">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="pointer-events-auto flex items-center gap-2.5 bg-[var(--text-primary)] text-[var(--canvas-bg)] px-4 py-2.5 rounded-full shadow-lg text-xs sm:text-sm font-medium"
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--human-accent)] shrink-0" />
            ) : toast.tone === "spark" ? (
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
            <span className="leading-snug">{toast.message}</span>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors ml-1 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
