import { useEffect, useState } from "react";
import { Download, RefreshCw, Wifi, WifiOff, X } from "lucide-react";
import { registerServiceWorker, useInstallPrompt, useNetworkStatus } from "@/lib/pwa";

export function PwaStatus() {
  const { online, reconnected } = useNetworkStatus();
  const { canInstall, showIosHint, promptInstall, dismiss } = useInstallPrompt();
  const [updateReg, setUpdateReg] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    registerServiceWorker((reg) => {
      setUpdateReg(reg);
    });
  }, []);

  const applyUpdate = () => {
    if (!updateReg?.waiting) return;
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    updateReg.waiting.postMessage({ type: "SKIP_WAITING" });
  };

  return (
    <>
      {/* Offline / Reconnected banner */}
      {!online && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[110] w-[calc(100%-2rem)] max-w-md card-float rounded-2xl px-4 py-2.5 bg-[var(--peach-soft)] border border-[var(--peach)] flex items-center gap-2.5 text-xs font-semibold text-[var(--peach-ink)]"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>You're offline — AI scans and syncing are paused.</span>
        </div>
      )}

      {online && reconnected && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[110] w-[calc(100%-2rem)] max-w-md card-float rounded-2xl px-4 py-2.5 bg-[var(--mint-soft)] border border-[var(--mint)] flex items-center gap-2.5 text-xs font-semibold text-[var(--mint-ink)]"
        >
          <Wifi className="w-4 h-4 shrink-0" />
          <span>Back online — syncing resumed.</span>
        </div>
      )}

      {/* Update available prompt */}
      {updateReg && (
        <div className="fixed bottom-[calc(5.8rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[95] w-[calc(100%-2rem)] max-w-md card-float rounded-2xl p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--lavender-soft)] text-[var(--lavender-ink)] flex items-center justify-center shrink-0">
            <RefreshCw className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-foreground">Update available</p>
            <p className="text-[11px] text-muted-foreground">Refresh to load the latest version.</p>
          </div>
          <button
            type="button"
            onClick={applyUpdate}
            className="rounded-xl bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold shrink-0"
          >
            Update
          </button>
        </div>
      )}

      {/* Dismissible Android/Chromium install banner */}
      {canInstall && !updateReg && (
        <div className="fixed bottom-[calc(5.8rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md card-float rounded-3xl p-3.5 flex items-center gap-3">
          <img
            src="/icons/icon-192.png"
            alt="CarbsFit icon"
            className="w-11 h-11 rounded-2xl shrink-0 bg-[var(--lavender-soft)]"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-foreground">Install CarbsFit</p>
            <p className="text-[11px] text-muted-foreground">Add to your home screen for quick access.</p>
          </div>
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="rounded-xl bg-primary text-primary-foreground px-3 py-2 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> Install
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install prompt"
            className="w-7 h-7 rounded-full bg-surface-elevated text-muted-foreground flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Subtle iOS Safari instruction */}
      {showIosHint && !updateReg && (
        <div className="fixed bottom-[calc(5.8rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md card-float rounded-2xl p-3.5 flex items-center gap-3">
          <img
            src="/icons/icon-192.png"
            alt="CarbsFit icon"
            className="w-10 h-10 rounded-xl shrink-0"
          />
          <p className="text-[11px] text-muted-foreground flex-1 leading-snug">
            Install CarbsFit: tap <strong className="text-foreground">Share</strong> then{" "}
            <strong className="text-foreground">Add to Home Screen</strong>.
          </p>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss hint"
            className="w-7 h-7 rounded-full bg-surface-elevated text-muted-foreground flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
