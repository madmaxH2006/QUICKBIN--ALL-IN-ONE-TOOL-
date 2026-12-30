import { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import type { RouteState } from '../types';

interface NavbarProps {
  route: RouteState;
  onNavigate: (next: RouteState) => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: Array<{ label: string; target: RouteState; activeMatch: (r: RouteState) => boolean }> = [
  { label: 'Home', target: { view: 'home' }, activeMatch: (r) => r.view === 'home' },
  {
    label: 'All Tools',
    target: { view: 'directory', category: 'all' },
    activeMatch: (r) => r.view === 'directory' && r.category === 'all',
  },
  {
    label: 'PDF Tools',
    target: { view: 'directory', category: 'pdf' },
    activeMatch: (r) => r.view === 'directory' && r.category === 'pdf',
  },
  {
    label: 'Image Tools',
    target: { view: 'directory', category: 'image' },
    activeMatch: (r) => r.view === 'directory' && r.category === 'image',
  },
  {
    label: 'Student Tools',
    target: { view: 'directory', category: 'student' },
    activeMatch: (r) => r.view === 'directory' && r.category === 'student',
  },
  {
    label: 'About',
    target: { view: 'about' },
    activeMatch: (r) => r.view === 'about' || r.view === 'privacy',
  },
];

export function Navbar({ route, onNavigate, onOpenSearch }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (next: RouteState) => {
    setMobileOpen(false);
    onNavigate(next);
  };

  return (
    <header className="sticky top-0 z-40 h-15 w-full bg-[#0B0B0D]/95 backdrop-blur-sm border-b border-[#292932]">
      <div className="max-w-[1280px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
        {/* Zone 1: Logo + clean single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ view: 'home' })}
          className="inline-flex items-center gap-2 text-[17px] font-bold tracking-[0.04em] text-[#F4F4F5] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="QUICKBIN home"
        >
          <img
            src="/assets/aistudio/Quick_File_Bin_Icon_075d57c8.png"
            alt=""
            className="h-8 sm:h-9 w-auto object-contain shrink-0 select-none"
          />
          <span>QUICKBIN</span>
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-[13px] font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.activeMatch(route);
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.target)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b ${
                  active
                    ? 'text-[#F4F4F5] border-[#9B7BFF]'
                    : 'text-[#92929E] border-transparent hover:text-[#F4F4F5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search trigger + quiet mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2.5 h-9 px-3.5 rounded-md bg-[#131318] border border-[#292932] hover:border-[#393946] text-[13px] text-[#92929E] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Search tools (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-[#92929E]" aria-hidden="true" />
            <span className="hidden sm:inline">Search tools</span>
            <kbd className="hidden sm:inline font-mono text-[11px] text-[#6E6E7A] ml-1">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden flex items-center justify-center w-9 h-9 rounded-md border border-[#292932] bg-[#131318] text-[#F4F4F5] hover:border-[#393946] cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0B0B0D] border-b border-[#292932]">
          <nav className="max-w-[1280px] mx-auto px-4 py-3 flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const active = item.activeMatch(route);
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNav(item.target)}
                  className={`w-full text-left px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#191920] text-[#F4F4F5]'
                      : 'text-[#92929E] hover:bg-[#131318] hover:text-[#F4F4F5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
