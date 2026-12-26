"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCircle2, Info, Sparkles, X } from "lucide-react";
import { useDaycare } from "@/context/DaycareContext";

export function ToastContainer() {
  const router = useRouter();
  const { toasts, dismissToast } = useDaycare();

  return (
    <div className="fixed top-4 md:top-auto md:bottom-5 left-1/2 -translate-x-1/2 z-[130] flex flex-col gap-2 items-center pointer-events-none px-4 w-full max-w-md">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onClick={() => {
              if (toast.href) {
                dismissToast(toast.id);
                router.push(toast.href);
              }
            }}
            className={`pointer-events-auto flex items-center gap-2.5 bg-[var(--text-primary)] text-[var(--canvas-bg)] px-4 py-2.5 rounded-2xl md:rounded-full shadow-xl text-xs sm:text-sm font-medium max-w-full ${
              toast.href ? "cursor-pointer hover:opacity-95" : ""
            }`}
          >
            {toast.href ? (
              <Bell className="w-4 h-4 text-rose-400 shrink-0" />
            ) : toast.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--human-accent)] shrink-0" />
            ) : toast.tone === "spark" ? (
              <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
            <span className="leading-snug truncate">{toast.message}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                dismissToast(toast.id);
              }}
              className="opacity-70 hover:opacity-100 text-[var(--canvas-bg)] transition-opacity ml-1 cursor-pointer shrink-0"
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
