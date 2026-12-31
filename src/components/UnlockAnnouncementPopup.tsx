import { useEffect, useState } from 'react';
import { ArrowRight, Unlock, X } from 'lucide-react';

const DISMISS_KEY = 'quickbin_dismissed_unlock_popup_v1';

interface UnlockAnnouncementPopupProps {
  hidden: boolean;
  onOpenUnlock: () => void;
}

/**
 * Dismissible bottom-right announcement popup highlighting the new Unlock PDF tool.
 * Dismissal persists locally in localStorage so it never reappears after closing.
 */
export function UnlockAnnouncementPopup({ hidden, onOpenUnlock }: UnlockAnnouncementPopupProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (dismissed || hidden) return;
    const timer = window.setTimeout(() => setVisible(true), 450);
    return () => window.clearTimeout(timer);
  }, [dismissed, hidden]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  };

  if (dismissed || hidden || !visible) return null;

  return (
    <aside
      aria-label="New tool announcement"
      className="qb-callout-panel fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 w-[calc(100vw-2rem)] max-w-[330px] rounded-xl bg-[#131318] border-2 border-dashed border-[#9B7BFF]/75 shadow-[6px_6px_0px_#0B0B0D] p-4"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss announcement"
        className="absolute top-2.5 right-2.5 p-1 rounded text-[#6E6E7A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>

      <div className="flex items-start gap-3 pr-5">
        <div className="w-9 h-9 rounded-lg bg-[#B8F36B]/15 border border-[#B8F36B]/50 flex items-center justify-center text-[#B8F36B] shrink-0 mt-0.5">
          <Unlock className="w-4 h-4" aria-hidden="true" />
        </div>

        <div className="space-y-1.5 min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#9B7BFF] font-semibold">
            New tool
          </p>
          <p className="text-xs sm:text-[13px] text-[#F4F4F5] leading-relaxed">
            Now you can unlock a password-protected PDF using the <span className="font-semibold">PDF Unlock</span> tool.
          </p>
          <button
            type="button"
            onClick={() => {
              handleDismiss();
              onOpenUnlock();
            }}
            className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#B8F36B] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            Click here
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
