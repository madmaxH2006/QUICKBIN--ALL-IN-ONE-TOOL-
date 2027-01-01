import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles, Star } from 'lucide-react';
import { CoffeeCompanionSection } from '../components/CoffeeCompanionSection';
import { HandoutWhatsNewCallout, type CalloutToolId } from '../components/HandoutWhatsNewCallout';
import {
  CategoryBentoShowcase,
  MostUsedSection,
  PrivacyPromiseSection,
  RecentAndFavoritesSection,
} from '../components/HomeShowcaseSections';
import { ToolIcon } from '../components/icons';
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHoveredCallout(null);
        setPinnedCallout(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelCloseTimer();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeCallout = hoveredCallout ?? pinnedCallout;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
      {/* Hero section */}
      <section className="pt-12 sm:pt-16 pb-12 sm:pb-16">
        <div className="max-w-3xl mb-14 sm:mb-14">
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

      {/* New tools — horizontal expanding shelf with inline side explanation */}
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
              {activeCallout ? 'Collapse view' : 'Hover any card to expand'}
            </button>
          </div>

          <div
            className="flex flex-col lg:flex-row gap-3 items-stretch lg:h-[236px]"
            onMouseEnter={cancelCloseTimer}
            onMouseLeave={scheduleCloseCallout}
          >
            {newTools.map((tool) => {
              const calloutId = tool.id as CalloutToolId;
              const isActiveCard = activeCallout === calloutId;
              const isShrunk = activeCallout !== null && !isActiveCard;
              const isFavorite = favorites.includes(tool.id);

              return (
                <div
                  key={tool.id}
                  onMouseEnter={() => openCallout(calloutId)}
                  onFocus={() => openCallout(calloutId)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      scheduleCloseCallout();
                    }
                  }}
                  className={`group relative rounded-lg transition-[flex-grow,flex-basis,background-color,border-color,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActiveCard
                      ? 'lg:flex-[1_1_0%] lg:min-w-0 bg-[#131318] border-2 border-dashed border-[#9B7BFF]/75'
                      : isShrunk
                      ? 'lg:flex-[0_0_58px] xl:flex-[0_0_68px] lg:min-w-[58px] bg-[#131318]/85 border border-[#292932] hover:border-[#9B7BFF]/50 hover:bg-[#191920] lg:opacity-75 hover:opacity-100'
                      : 'lg:flex-[1_1_0%] lg:min-w-0 bg-[#131318] border border-[#292932] hover:border-[#393946] hover:bg-[#191920]'
                  }`}
                >
                  {/* Tiny corner drafting dots when expanded */}
                  {isActiveCard && (
                    <>
                      <span
                        className="w-2 h-2 rounded-full bg-[#B8F36B] absolute -top-1 -left-1 pointer-events-none"
                        aria-hidden="true"
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-[#9B7BFF] absolute -top-1 -right-1 pointer-events-none"
                        aria-hidden="true"
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-[#9B7BFF] absolute -bottom-1 -left-1 pointer-events-none"
                        aria-hidden="true"
                      />
                      <span
                        className="w-2 h-2 rounded-full bg-[#B8F36B] absolute -bottom-1 -right-1 pointer-events-none"
                        aria-hidden="true"
                      />
                    </>
                  )}

                  {/* Shrunken desktop spine view */}
                  {isShrunk ? (
                    <button
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      aria-label={`Open ${tool.name}`}
                      className="w-full h-full p-3.5 lg:p-2.5 flex lg:flex-col items-center lg:items-center gap-3 lg:gap-3.5 text-left lg:text-center cursor-pointer overflow-hidden"
                    >
                      <div className="w-8 h-8 rounded-md bg-[#191920] border border-[#292932] flex items-center justify-center text-[#9B7BFF] shrink-0">
                        <ToolIcon name={tool.icon} className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-semibold text-[#F4F4F5] lg:hidden truncate">
                        {tool.name}
                      </span>
                      <span className="hidden lg:block [writing-mode:vertical-rl] rotate-180 text-[11px] font-medium text-[#92929E] group-hover:text-[#F4F4F5] transition-colors whitespace-nowrap truncate max-h-[156px]">
                        {tool.name}
                      </span>
                    </button>
                  ) : (
                    /* Idle or expanded inline card layout */
                    <div
                      className={`h-full p-4 lg:p-5 flex flex-col ${
                        isActiveCard ? 'lg:flex-row lg:items-stretch gap-4' : ''
                      }`}
                    >
                      {/* Primary card face */}
                      <div
                        className={`relative flex flex-col justify-between gap-3 ${
                          isActiveCard
                            ? 'lg:w-[196px] xl:w-[210px] shrink-0'
                            : 'w-full h-full'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onOpenTool(tool.id)}
                          className="text-left w-full flex flex-col gap-3 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className={`w-9 h-9 rounded-md border flex items-center justify-center text-[#9B7BFF] transition-colors ${
                                isActiveCard
                                  ? 'bg-[#0B0B0D] border-[#9B7BFF]/50'
                                  : 'bg-[#191920] group-hover:bg-[#0B0B0D] border-[#292932]'
                              }`}
                            >
                              <ToolIcon name={tool.icon} className="w-4 h-4" />
                            </div>
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[#F4F4F5] leading-snug">
                              {tool.name}
                            </h3>
                            <p className="text-xs text-[#92929E] mt-1.5 leading-relaxed line-clamp-3">
                              {tool.shortDesc}
                            </p>
                          </div>
                        </button>

                        <div className="pt-2.5 border-t border-[#292932]/80 flex items-center justify-between gap-2">
                          {isActiveCard ? (
                            <button
                              type="button"
                              onClick={() => onOpenTool(tool.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold text-[#B8F36B] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                            >
                              Open tool
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          ) : (
                            <>
                              <span className="text-[11px] font-mono text-[#6E6E7A] capitalize">
                                {tool.category}
                              </span>
                              <span className="text-[11px] text-[#92929E] group-hover:text-[#B8F36B] inline-flex items-center gap-1 transition-colors">
                                Preview
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(tool.id);
                          }}
                          className={`absolute top-0 right-0 p-1 rounded transition-colors cursor-pointer ${
                            isFavorite
                              ? 'text-[#F4D35E]'
                              : 'text-[#6E6E7A] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-[#F4F4F5]'
                          }`}
                          aria-label={
                            isFavorite
                              ? `Remove ${tool.name} from favorites`
                              : `Save ${tool.name} to favorites`
                          }
                          aria-pressed={isFavorite}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {/* Inline side explanation with horizontal marching-dot arrow */}
                      {isActiveCard && (
                        <HandoutWhatsNewCallout
                          toolId={calloutId}
                          onOpenTool={(id) => onOpenTool(id)}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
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
