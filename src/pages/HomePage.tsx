import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { CoffeeCompanionSection } from '../components/CoffeeCompanionSection';
import { HandoutWhatsNewCallout } from '../components/HandoutWhatsNewCallout';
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
  const popular = TOOLS.filter((t) => t.popular).slice(0, 8);
  const pdfHighlight = TOOLS.filter((t) => t.category === 'pdf').slice(0, 8);
  const imageHighlight = TOOLS.filter((t) => t.category === 'image').slice(0, 8);
  const studentHighlight = TOOLS.filter((t) => t.category === 'student').slice(0, 8);
  const newTools = [
    'pdf-handout',
    'signature-cleaner',
    'passport-photo',
    'password-generator',
  ]
    .map((id) => TOOL_BY_ID[id])
    .filter(Boolean);
  const recentTools = recentIds.map((id) => TOOL_BY_ID[id]).filter(Boolean).slice(0, 4);
  const favoriteTools = favorites.map((id) => TOOL_BY_ID[id]).filter(Boolean);

  const [handoutHovered, setHandoutHovered] = useState(false);
  const [handoutPinned, setHandoutPinned] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openHandoutCallout = () => {
    cancelCloseTimer();
    setHandoutHovered(true);
  };

  const scheduleCloseHandoutCallout = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHandoutHovered(false);
    }, 180);
  };

  useEffect(() => {
    return () => cancelCloseTimer();
  }, []);

  const showHandoutCallout = handoutHovered || handoutPinned;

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

      {/* Recently used & Favorites when present */}
      {(recentTools.length > 0 || favoriteTools.length > 0) && (
        <section className="py-10 border-t border-[#292932] space-y-10">
          {favoriteTools.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-[#F4F4F5] mb-4">Favorites</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {favoriteTools.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isFavorite
                    onOpen={onOpenTool}
                    onToggleFavorite={onToggleFavorite}
                  />
                ))}
              </div>
            </div>
          )}

          {recentTools.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-[#F4F4F5] mb-4">Recently used</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {recentTools.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isFavorite={favorites.includes(tool.id)}
                    onOpen={onOpenTool}
                    onToggleFavorite={onToggleFavorite}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* New tools */}
      {newTools.length > 0 && (
        <section className="py-10 border-t border-[#292932]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-[#F4F4F5]">Just added</h2>
              <p className="text-xs text-[#92929E] mt-1">
                Handout grids, signature cleanup, passport photos, and offline password/token generation — also listed under their own sections below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHandoutPinned((prev) => !prev)}
              aria-expanded={showHandoutCallout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8F36B] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {showHandoutCallout ? 'Hide PDF Handout note' : 'Hover PDF Handout Maker: what’s new'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
            {newTools.map((tool, idx) => {
              const isHandout = tool.id === 'pdf-handout';
              const responsiveOrder = isHandout
                ? 'order-1 sm:order-1 lg:order-1'
                : idx === 1
                ? 'order-3 sm:order-2 lg:order-1'
                : idx === 2
                ? 'order-4 sm:order-4 lg:order-1'
                : 'order-5 sm:order-5 lg:order-1';
              const card = (
                <ToolCard
                  tool={tool}
                  isFavorite={favorites.includes(tool.id)}
                  onOpen={onOpenTool}
                  onToggleFavorite={onToggleFavorite}
                />
              );
              if (!isHandout) {
                return (
                  <div key={tool.id} className={`${responsiveOrder} flex flex-col [&>*:first-child]:h-full`}>
                    {card}
                  </div>
                );
              }
              return (
                <div
                  key={tool.id}
                  onMouseEnter={openHandoutCallout}
                  onMouseLeave={scheduleCloseHandoutCallout}
                  onFocus={openHandoutCallout}
                  onBlur={scheduleCloseHandoutCallout}
                  className={`${responsiveOrder} relative rounded-lg flex flex-col [&>*:first-child]:h-full transition-all ${
                    showHandoutCallout
                      ? 'outline-2 outline-dashed outline-[#9B7BFF]/80 outline-offset-3'
                      : 'outline-1 outline-dashed outline-[#9B7BFF]/35 outline-offset-2'
                  }`}
                >
                  {card}
                  {/* Connected marching-dot SVG arrow starting right on the card bottom outline and ending on the callout box top border */}
                  {showHandoutCallout && (
                    <svg
                      viewBox="0 0 80 48"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 -translate-x-1/4 top-[calc(100%+5px)] w-20 h-[49px] overflow-visible z-20"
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
                        d="M 20 3 C 20 24, 52 20, 56 44"
                        stroke="#9B7BFF"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        className="qb-dash-arrow"
                      />
                      <path
                        d="M 48 37 L 56 46 L 63 36"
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
              open={showHandoutCallout}
              onOpenTool={() => onOpenTool('pdf-handout')}
              onKeepOpen={openHandoutCallout}
              onRelease={scheduleCloseHandoutCallout}
            />
          </div>
        </section>
      )}

      {/* Popular tools */}
      <section className="py-10 border-t border-[#292932]">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F5]">Popular tools</h2>
            <p className="text-xs text-[#92929E] mt-1">
              Most-used utilities for assignment merging, size limits, and image conversion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'directory', category: 'all' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9B7BFF] hover:text-[#AD92FF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse all {TOOLS.length}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {popular.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              isFavorite={favorites.includes(tool.id)}
              onOpen={onOpenTool}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* PDF Tools */}
      <section className="py-10 border-t border-[#292932]">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F5]">PDF tools</h2>
            <p className="text-xs text-[#92929E] mt-1">
              Organize, compress, annotate, sign, redact, convert, and inspect PDFs locally.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'directory', category: 'pdf' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92929E] hover:text-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            All PDF tools
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {pdfHighlight.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              isFavorite={favorites.includes(tool.id)}
              onOpen={onOpenTool}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* Image Tools */}
      <section className="py-10 border-t border-[#292932]">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F5]">Image tools</h2>
            <p className="text-xs text-[#92929E] mt-1">
              Compress, resize, crop, convert, watermark, and strip EXIF metadata.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'directory', category: 'image' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92929E] hover:text-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            All image tools
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {imageHighlight.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              isFavorite={favorites.includes(tool.id)}
              onOpen={onOpenTool}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>

      {/* Student Essentials */}
      <section className="py-10 border-t border-[#292932]">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F4F5]">Student essentials</h2>
            <p className="text-xs text-[#92929E] mt-1">
              Assignment helpers, slide/DOCX utilities, OCR, QR codes, text cleaners, and ZIP archives.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'directory', category: 'student' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92929E] hover:text-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            All student tools
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {studentHighlight.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              isFavorite={favorites.includes(tool.id)}
              onOpen={onOpenTool}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
