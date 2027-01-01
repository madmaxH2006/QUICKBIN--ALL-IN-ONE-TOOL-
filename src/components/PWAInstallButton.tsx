import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const OFFLINE_PHRASES = [
  'Download offline',
  'Works with no Wi-Fi',
  'Install as an app',
  'Save to home screen',
];

interface InstallGuideModalProps {
  open: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isInstallable: boolean;
  onInstall: () => void;
  onClose: () => void;
}

function InstallGuideModal({
  open,
  isIOS,
  isAndroid,
  isInstallable,
  onInstall,
  onClose,
}: InstallGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickbin-install-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-xl border border-[#393946] bg-[#131318] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-md text-[#92929E] hover:text-[#F4F4F5] hover:bg-[#191920] transition-colors cursor-pointer"
          aria-label="Close install instructions"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <img
            src="/pwa-192x192.png"
            alt=""
            className="w-11 h-11 rounded-lg border border-[#292932] shrink-0"
          />
          <div>
            <h3 id="quickbin-install-title" className="text-base font-bold text-[#F4F4F5]">
              Install QUICKBIN for offline use
            </h3>
            <p className="text-xs text-[#92929E]">
              Runs directly from your home screen or desktop — no internet needed.
            </p>
          </div>
        </div>

        {isInstallable && (
          <button
            type="button"
            onClick={async () => {
              await onInstall();
              onClose();
            }}
            className="w-full mb-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#9B7BFF] hover:bg-[#AD92FF] px-4 py-2.5 text-sm font-semibold text-[#0B0B0D] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Install now
          </button>
        )}

        <div className="space-y-3 text-xs text-[#92929E] leading-relaxed">
          <div
            className={`rounded-lg border p-3.5 ${
              isAndroid
                ? 'border-[#9B7BFF]/60 bg-[#9B7BFF]/8'
                : 'border-[#292932] bg-[#0B0B0D]/60'
            }`}
          >
            <div className="flex items-center gap-2 text-[#F4F4F5] font-semibold mb-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
              <span>Android (Chrome / Edge)</span>
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>Open the browser menu (<strong className="text-[#F4F4F5]">⋮</strong>) in the top right.</li>
              <li>Tap <strong className="text-[#F4F4F5]">Install app</strong> or <strong className="text-[#F4F4F5]">Add to Home screen</strong>.</li>
              <li>QUICKBIN launches fullscreen like a native app and works offline.</li>
            </ol>
          </div>

          <div
            className={`rounded-lg border p-3.5 ${
              isIOS
                ? 'border-[#9B7BFF]/60 bg-[#9B7BFF]/8'
                : 'border-[#292932] bg-[#0B0B0D]/60'
            }`}
          >
            <div className="flex items-center gap-2 text-[#F4F4F5] font-semibold mb-1.5">
              <Share className="w-3.5 h-3.5 text-[#9B7BFF]" aria-hidden="true" />
              <span>iPhone &amp; iPad (Safari)</span>
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>Tap the <strong className="text-[#F4F4F5]">Share</strong> icon in Safari&apos;s toolbar.</li>
              <li>Scroll down and tap <strong className="text-[#F4F4F5]">Add to Home Screen</strong>.</li>
              <li>Open QUICKBIN from your home screen anytime, even offline.</li>
            </ol>
          </div>

          <div className="rounded-lg border border-[#292932] bg-[#0B0B0D]/60 p-3.5">
            <div className="flex items-center gap-2 text-[#F4F4F5] font-semibold mb-1.5">
              <Monitor className="w-3.5 h-3.5 text-[#F4D35E]" aria-hidden="true" />
              <span>Desktop (Chrome / Edge / Brave)</span>
            </div>
            <p>
              Click the <strong className="text-[#F4F4F5]">Install</strong> icon in the right side of the address bar, or open menu → <strong className="text-[#F4F4F5]">Save and share → Install QUICKBIN</strong>.
            </p>
          </div>
        </div>

        <p className="mt-4 pt-3 border-t border-[#292932] text-[11px] text-[#6E6E7A] leading-relaxed">
          Note: Browsers install QUICKBIN as a secure offline web app (PWA) instead of a raw <code className="font-mono text-[#92929E]">.apk</code> file — no sideload warnings, tiny size, and automatic updates when you reconnect.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-lg border border-[#292932] bg-[#191920] hover:border-[#393946] py-2 text-xs font-semibold text-[#F4F4F5] transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

/**
 * Peeking folder tab tucked behind the top-right edge of the "Drop anything" box.
 * Pops upward and types out offline install prompts character by character.
 */
export function DropzoneOfflineTab() {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [typed, setTyped] = useState(OFFLINE_PHRASES[0]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (isInstalled) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setTyped(OFFLINE_PHRASES[0]);
      return;
    }

    const currentPhrase = OFFLINE_PHRASES[phraseIdx];
    let delay = deleting ? 36 : 68;

    if (!deleting && typed === currentPhrase) {
      delay = 1900;
    } else if (deleting && typed.length === 0) {
      delay = 280;
    }

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (typed.length < currentPhrase.length) {
          setTyped(currentPhrase.slice(0, typed.length + 1));
        } else {
          setDeleting(true);
        }
      } else {
        if (typed.length > 0) {
          setTyped(typed.slice(0, -1));
        } else {
          setDeleting(false);
          setPhraseIdx((prev) => (prev + 1) % OFFLINE_PHRASES.length);
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [typed, deleting, phraseIdx, isInstalled]);

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (isInstalled) {
    return (
      <div className="qb-tab-peek absolute right-5 sm:right-8 -top-[34px] z-0 h-[46px] pb-3 px-3.5 rounded-t-xl border border-b-0 border-dashed border-[#B8F36B]/55 bg-[#191920] inline-flex items-center gap-1.5 text-[11px] font-mono text-[#B8F36B] pointer-events-none select-none">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Installed offline</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Download QUICKBIN for offline use"
        className="qb-tab-peek absolute right-5 sm:right-8 -top-[34px] z-0 h-[48px] px-3.5 sm:px-4 pb-3 rounded-t-xl border border-b-0 border-dashed border-[#9B7BFF]/75 hover:border-[#B8F36B] bg-[#191920] hover:bg-[#1E192E] inline-flex items-center gap-2 text-[11px] sm:text-xs font-mono text-[#F4F4F5] hover:-translate-y-1.5 transition-[transform,border-color,background-color] duration-200 cursor-pointer max-w-[calc(100%-2.5rem)]"
      >
        <Download className="w-3.5 h-3.5 text-[#B8F36B] shrink-0" aria-hidden="true" />
        <span className="truncate">
          {typed}
          <span
            className="qb-workbench-caret inline-block w-[6px] h-[12px] ml-0.5 align-[-1px] bg-[#B8F36B]"
            aria-hidden="true"
          />
        </span>
      </button>

      <InstallGuideModal
        open={showGuide}
        isIOS={isIOS}
        isAndroid={isAndroid}
        isInstallable={isInstallable}
        onInstall={install}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
}
