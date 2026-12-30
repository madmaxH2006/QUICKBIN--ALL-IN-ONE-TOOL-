import type { RouteState } from '../types';

interface FooterProps {
  onNavigate: (next: RouteState) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="mt-20 border-t border-[#292932] bg-[#0B0B0D]/80 backdrop-blur-[2px]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          <div className="max-w-md space-y-2">
            <p className="text-sm font-bold tracking-[0.04em] text-[#F4F4F5]">QUICKBIN</p>
            <p className="text-sm text-[#92929E]">Built for students. Useful for everyone.</p>
            <p className="text-xs text-[#6E6E7A] leading-relaxed pt-1">
              Most tools run entirely in your browser using client-side Web APIs so your documents never leave your device. Tools with format or codec limits note them clearly before you process.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[#92929E]">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'directory', category: 'all' })}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              All Tools
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'directory', category: 'pdf' })}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              PDF Tools
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'directory', category: 'image' })}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Image Tools
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'privacy' })}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'about' })}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'contact' })}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Contact
            </button>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#292932]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6E6E7A]">
          <span>No accounts · No watermarks · Free forever</span>
          <span>Made for Lovely Professional University (LPU) students and everyday workflows</span>
        </div>
      </div>
    </footer>
  );
}
