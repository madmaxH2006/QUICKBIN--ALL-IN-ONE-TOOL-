import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CoffeeCompanionSection } from '../components/CoffeeCompanionSection';
import { HandoutWhatsNewCallout, type CalloutToolId } from '../components/HandoutWhatsNewCallout';
import {
  CategoryBentoShowcase,
  MostUsedSection,
  PrivacyPromiseSection,
  RecentAndFavoritesSection,
} from '../components/HomeShowcaseSections';
import { ToolCard } from '../components/ToolCard';
import { UniversalDropzone } from '../components/UniversalDropzone';
import { TOOL_BY_ID, TOOLS } from '../data/tools';
import type { RouteState, WorkspaceFile } from '../types';

interface HomePageProps {
  favorites: string[];
  recentIds: string[];
  onNavigate: (next: RouteState) => void;
  onOpenTool: (toolId: string) => void;
  onLaunchWithFiles: (toolId: string, files: WorkspaceFile[]) => void;
  onToggleFavorite: (toolId: string) => void;
}

export function HomePage({
  favorites,
  recentIds,
  onNavigate,
  onOpenTool,
  onLaunchWithFiles,
  onToggleFavorite,
}: HomePageProps) {
  const newTools = [
    'pdf-handout',
    'unlock-pdf',
    'signature-cleaner',
    'passport-photo',
    'password-generator',
  ]
    .map((id) => TOOL_BY_ID[id])
    .filter(Boolean);
  const recentTools = recentIds.map((id) => TOOL_BY_ID[id]).filter(Boolean).slice(0, 4);
  const favoriteTools = favorites.map((id) => TOOL_BY_ID[id]).filter(Boolean);

  const [hoveredCallout, setHoveredCallout] = useState<CalloutToolId | null>(null);
  const [pinnedCallout, setPinnedCallout] = useState<CalloutToolId | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openCallout = (id: CalloutToolId) => {
    cancelCloseTimer();
    setHoveredCallout(id);
  };

  const scheduleCloseCallout = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredCallout(null);
    }, 180);
  };

  useEffect(() => {
    return () => cancelCloseTimer();
  }, []);

  const activeCallout = hoveredCallout ?? pinnedCallout;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
      {/* Hero section */}
      <section className="pt-12 sm:pt-16 pb-12 sm:pb-16">
        <div className="max-w-3xl mb-8 sm:mb-10">
          <p className="text-xs font-medium text-[#B8F36B] mb-3">
            Free forever · No login · Runs locally in your browser
          </p>
          <h1 className="text-[clamp(2rem,4.4vw,3.35rem)] font-bold tracking-[-0.03em] leading-[1.08] text-[#F4F4F5] [text-wrap:balance]">
            Deadlines don&apos;t wait. Neither should your tools.
          </h1>
          <p className="text-[15px] sm:text-base text-[#92929E] mt-4 max-w-2xl leading-relaxed">
            Merge, compress, convert, edit, and organize your files. Everything you need for assignments, lab reports, and campus portals in one fast place.
          </p>
        </div>

        <UniversalDropzone onLaunchToolWithFiles={onLaunchWithFiles} />

        <CoffeeCompanionSection />

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#6E6E7A]">
          <span className="font-mono tabular-nums text-[#92929E]">{TOOLS.length} browser tools</span>
          <span aria-hidden="true">·</span>
          <span>No watermarks on exports</span>
          <span aria-hidden="true">·</span>
          <span>No daily caps</span>
          <span aria-hidden="true">·</span>
          <span>Built for students &amp; everyday work</span>
        </div>
      </section>

      {/* Side-by-side Recently used & Favorites (always shown cleanly with empty states) */}
      <RecentAndFavoritesSection
        recentTools={recentTools}
        favoriteTools={favoriteTools}
        favorites={favorites}
        onOpenTool={onOpenTool}
        onToggleFavorite={onToggleFavorite}
        onBrowseAll={() => onNavigate({ view: 'directory', category: 'all' })}
      />

      {/* Ranked Most used directory */}
      <MostUsedSection onOpenTool={onOpenTool} />

      {/* New tools */}
      {newTools.length > 0 && (
        <section className="py-10 border-t border-[#292932]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-[#F4F4F5]">Just added</h2>
              <p className="text-xs text-[#92929E] mt-1">
                Handout grids, PDF unlock, signature cleanup, passport photos, and offline password/token generation.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setPinnedCallout((prev) => (prev ? null : 'pdf-handout'))
              }
              aria-expanded={activeCallout !== null}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8F36B] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {activeCallout ? 'Hide preview' : 'Hover any tool below: what’s new'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch">
            {newTools.map((tool, idx) => {
              const calloutId = tool.id as CalloutToolId;
              const isActiveCard = activeCallout === calloutId;
              // Order ensures the expanded callout always sits immediately below the hovered card's row
              const responsiveOrder =
                idx === 0
                  ? 'order-1 sm:order-1 lg:order-1'
                  : idx === 1
                  ? 'order-3 sm:order-2 lg:order-1'
                  : idx === 2
                  ? 'order-5 sm:order-4 lg:order-1'
                  : idx === 3
                  ? 'order-7 sm:order-5 lg:order-1'
                  : 'order-9 sm:order-7 lg:order-1';
              const isRightEdgeDesktop = idx === newTools.length - 1;
              return (
                <div
                  key={tool.id}
                  onMouseEnter={() => openCallout(calloutId)}
                  onMouseLeave={scheduleCloseCallout}
                  onFocus={() => openCallout(calloutId)}
                  onBlur={scheduleCloseCallout}
                  className={`${responsiveOrder} relative rounded-lg flex flex-col [&>*:first-child]:h-full`}
                >
                  <ToolCard
                    tool={tool}
                    isFavorite={favorites.includes(tool.id)}
                    onOpen={onOpenTool}
                    onToggleFavorite={onToggleFavorite}
                  />
                  {/* Connected marching-dot SVG arrow starting flush on the card bottom border and ending on the callout box top border */}
                  {isActiveCard && (
                    <svg
                      viewBox="0 0 80 54"
                      fill="none"
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-1/2 top-full w-20 h-[54px] overflow-visible z-20 ${
                        isRightEdgeDesktop
                          ? '-translate-x-1/4 lg:-translate-x-3/4 lg:-scale-x-100'
                          : '-translate-x-1/4'
                      }`}
                    >
                      <circle cx="20" cy="0" r="3.5" fill="#B8F36B" />
                      <circle
                        cx="20"
                        cy="0"
                        r="6.5"
                        stroke="#B8F36B"
                        strokeOpacity="0.45"
                        strokeWidth="1.25"
                      />
                      <path
                        d="M 20 3 C 20 27, 52 23, 56 50"
                        stroke="#9B7BFF"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        className="qb-dash-arrow"
                      />
                      <path
                        d="M 48 43 L 56 52 L 63 42"
                        stroke="#B8F36B"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              );
            })}

            <HandoutWhatsNewCallout
              activeTool={activeCallout}
              onOpenTool={(id) => onOpenTool(id)}
              onKeepOpen={() => {
                cancelCloseTimer();
              }}
              onRelease={scheduleCloseCallout}
            />
          </div>
        </section>
      )}

      {/* Separate Bento Showcases: PDF, Image, and Student tools */}
      <CategoryBentoShowcase
        onOpenTool={onOpenTool}
        onBrowseCategory={(category) => onNavigate({ view: 'directory', category })}
      />

      {/* Local privacy promise & upcoming tools teaser */}
      <PrivacyPromiseSection />
    </div>
  );
}
