import { ArrowRight, Star } from 'lucide-react';
import { TOOL_BY_ID, TOOLS } from '../data/tools';
import type { ToolCategory, ToolDefinition } from '../types';
import { ToolIcon } from './icons';

/** Category color tokens harmonized with QUICKBIN's near-black grid palette */
const CATEGORY_ACCENT: Record<
  ToolCategory,
  { badgeBg: string; badgeText: string; iconBg: string; iconText: string; label: string }
> = {
  pdf: {
    badgeBg: 'bg-[#E8A598]/20',
    badgeText: 'text-[#F2B5A7]',
    iconBg: 'bg-[#E8A598]/90',
    iconText: 'text-[#121010]',
    label: 'PDF',
  },
  image: {
    badgeBg: 'bg-[#9B7BFF]/20',
    badgeText: 'text-[#C4B0FF]',
    iconBg: 'bg-[#9B7BFF]/95',
    iconText: 'text-[#0B0B0D]',
    label: 'Images',
  },
  student: {
    badgeBg: 'bg-[#B8F36B]/20',
    badgeText: 'text-[#C9F78C]',
    iconBg: 'bg-[#B8F36B]/90',
    iconText: 'text-[#0B0B0D]',
    label: 'Student',
  },
};

function getFormatHint(tool: ToolDefinition): string {
  if (tool.acceptedTypes.length === 0) return 'Generator';
  if (tool.acceptedTypes.includes('pdf') && tool.acceptedTypes.includes('image')) {
    return 'PDF · Image';
  }
  if (tool.acceptedTypes.includes('pdf')) return 'PDF';
  if (tool.acceptedTypes.includes('image')) return 'Image';
  if (tool.acceptedTypes.includes('docx')) return 'DOCX';
  if (tool.acceptedTypes.includes('pptx')) return 'PPTX';
  if (tool.acceptedTypes.includes('zip')) return 'ZIP';
  return 'Local';
}

/* -------------------------------------------------------------------------- */
/*  1. Side-by-side Recent Tools & Favorites (Image 1 top half)               */
/* -------------------------------------------------------------------------- */

interface RecentAndFavoritesProps {
  recentTools: ToolDefinition[];
  favoriteTools: ToolDefinition[];
  favorites: string[];
  onOpenTool: (toolId: string) => void;
  onToggleFavorite: (toolId: string) => void;
  onBrowseAll: () => void;
}

export function RecentAndFavoritesSection({
  recentTools,
  favoriteTools,
  favorites,
  onOpenTool,
  onToggleFavorite,
  onBrowseAll,
}: RecentAndFavoritesProps) {
  return (
    <section className="py-10 border-t border-[#292932]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recently used */}
        <div className="lg:col-span-8 flex flex-col">
          <div className="flex items-center gap-4 mb-4">
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#F4F4F5] whitespace-nowrap">
              Recently used
            </h2>
            <div className="h-px flex-1 bg-[#292932]" aria-hidden="true" />
            <button
              type="button"
              onClick={onBrowseAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#92929E] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              All
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentTools.length === 0 ? (
            <div className="flex-1 rounded-2xl border border-dashed border-[#292932] bg-[#131318]/80 qb-hatch px-6 py-10 flex flex-col justify-center">
              <h3 className="text-sm sm:text-[15px] font-semibold text-[#F4F4F5]">
                Nothing here yet
              </h3>
              <p className="text-xs sm:text-sm text-[#92929E] mt-1.5 max-w-md leading-relaxed">
                Tools you open show up here so you can pick up where you left off. Only tool names are kept, right inside this browser.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              {recentTools.slice(0, 4).map((tool) => {
                const accent = CATEGORY_ACCENT[tool.category];
                const isFav = favorites.includes(tool.id);
                return (
                  <div
                    key={tool.id}
                    className="group relative flex items-center justify-between gap-3 p-4 rounded-xl bg-[#131318] border border-[#292932] hover:border-[#393946] hover:bg-[#191920] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="flex items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div
                        className={`w-10 h-10 rounded-lg ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                      >
                        <ToolIcon name={tool.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F4F4F5] truncate">
                          {tool.name}
                        </p>
                        <p className="text-xs text-[#92929E] truncate">{accent.label}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(tool.id)}
                      aria-label={isFav ? `Remove ${tool.name} from favorites` : `Pin ${tool.name}`}
                      aria-pressed={isFav}
                      className={`p-1.5 rounded transition-colors cursor-pointer shrink-0 ${
                        isFav
                          ? 'text-[#F4D35E]'
                          : 'text-[#6E6E7A] hover:text-[#F4F4F5]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Your tools (Pinned favorites) */}
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex items-center gap-4 mb-4">
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#F4F4F5] whitespace-nowrap">
              Your tools
            </h2>
            <div className="h-px flex-1 bg-[#292932]" aria-hidden="true" />
          </div>

          {favoriteTools.length === 0 ? (
            <div className="flex-1 rounded-2xl border border-[#292932] bg-[#131318] px-6 py-8 flex flex-col justify-center">
              <Star className="w-5 h-5 text-[#F4F4F5]/80 mb-3" aria-hidden="true" />
              <h3 className="text-sm sm:text-[15px] font-semibold text-[#F4F4F5]">
                Pin your favorites
              </h3>
              <p className="text-xs sm:text-sm text-[#92929E] mt-1.5 leading-relaxed">
                Tap the star on any tool to keep it here. Favorites are stored locally in this browser.
              </p>
            </div>
          ) : (
            <div className="flex-1 rounded-2xl border border-[#292932] bg-[#131318] p-2 space-y-1 max-h-[220px] overflow-y-auto">
              {favoriteTools.map((tool) => {
                const accent = CATEGORY_ACCENT[tool.category];
                return (
                  <div
                    key={tool.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-[#191920] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div
                        className={`w-7 h-7 rounded-md ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                      >
                        <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs sm:text-sm font-medium text-[#F4F4F5] truncate">
                        {tool.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(tool.id)}
                      aria-label={`Remove ${tool.name} from favorites`}
                      aria-pressed
                      className="p-1 text-[#F4D35E] hover:opacity-80 cursor-pointer shrink-0"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  2. Ranked "Most used" two-column directory (Image 1 bottom half)          */
/* -------------------------------------------------------------------------- */

const MOST_USED_IDS = [
  'merge-pdf',
  'compress-pdf',
  'image-compressor',
  'pdf-handout',
  'assignment-merger',
  'signature-cleaner',
  'passport-photo',
  'password-generator',
  'images-to-pdf',
  'image-converter',
  'sign-pdf',
  'qr-generator',
];

interface MostUsedSectionProps {
  onOpenTool: (toolId: string) => void;
}

export function MostUsedSection({ onOpenTool }: MostUsedSectionProps) {
  const rankedTools = MOST_USED_IDS.map((id) => TOOL_BY_ID[id]).filter(Boolean);

  return (
    <section className="py-12 border-t border-[#292932]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left title column */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <p className="text-xs font-mono text-[#92929E] mb-2">
            Top {rankedTools.length}
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.06] text-[#F4F4F5]">
            Most used
          </h2>
          <p className="text-sm text-[#92929E] mt-3 max-w-xs leading-relaxed">
            Essential QUICKBIN utilities for assignments, size limits, signatures, photos, and everyday files.
          </p>
        </div>

        {/* Right 2-column ranked card */}
        <div className="lg:col-span-8 rounded-2xl bg-[#131318] border border-[#292932] p-2 sm:p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2">
            {rankedTools.map((tool, index) => {
              const accent = CATEGORY_ACCENT[tool.category];
              const rank = String(index + 1).padStart(2, '0');
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool.id)}
                  className="group flex items-center justify-between gap-3 px-3 sm:px-4 py-3.5 rounded-xl border border-transparent hover:bg-[#191920] hover:border-[#292932] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-6 text-sm font-mono tabular-nums font-semibold text-[#6E6E7A] group-hover:text-[#F4F4F5] transition-colors shrink-0">
                      {rank}
                    </span>
                    <div
                      className={`w-9 h-9 rounded-lg ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                    >
                      <ToolIcon name={tool.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4F4F5] truncate leading-tight">
                        {tool.name}
                      </p>
                      <p className="text-xs text-[#92929E] mt-0.5 truncate">
                        {accent.label}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#6E6E7A] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:text-[#F4F4F5] transition-all shrink-0"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  3. Category Bento Showcase (Image 2 style: Image, PDF, Student)           */
/* -------------------------------------------------------------------------- */

function BentoArtwork({ variant }: { variant: 'image-main' | 'pdf-main' | 'student-main' | 'compress' | 'handout' | 'signature' | 'password' | 'qr' }) {
  if (variant === 'image-main') {
    return (
      <div className="relative h-56 sm:h-64 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center gap-5 px-6 overflow-hidden">
        {/* Stylized photo frame */}
        <div className="relative w-44 sm:w-52 aspect-[4/3] rounded-lg bg-[#9B7BFF]/75 border border-[#C4B0FF]/50 overflow-hidden shadow-lg shrink-0">
          <div className="w-7 h-7 rounded-full bg-[#F4D35E] absolute top-4 right-5" />
          <svg viewBox="0 0 200 150" className="absolute inset-0 w-full h-full" preserveAspectRatio="none" aria-hidden="true">
            <polygon points="0,150 68,68 122,126 154,96 200,150" fill="#131318" stroke="#F4F4F5" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </div>
        {/* Subtle adjustment sliders */}
        <div className="hidden sm:flex flex-col gap-4 w-28 shrink-0" aria-hidden="true">
          {[68, 38, 82].map((pos, i) => (
            <div key={i} className="relative h-1.5 rounded-full bg-[#292932]">
              <div
                className="w-3.5 h-3.5 rounded bg-[#9B7BFF] border border-[#0B0B0D] absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
                style={{ left: `${pos}%` }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'pdf-main') {
    return (
      <div className="relative h-56 sm:h-64 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center gap-6 px-6 overflow-hidden">
        {/* Source stacked pages */}
        <div className="relative w-24 h-32 shrink-0" aria-hidden="true">
          {[2, 1, 0].map((idx) => (
            <div
              key={idx}
              className="absolute inset-0 rounded-md border border-[#393946] bg-[#131318] p-2.5 flex flex-col gap-1.5 shadow-md"
              style={{ transform: `translate(${idx * 6}px, ${-idx * 6}px)` }}
            >
              <div className="h-1.5 w-10 rounded bg-[#E8A598]/70" />
              <div className="h-1 w-full rounded bg-[#292932]" />
              <div className="h-1 w-4/5 rounded bg-[#292932]" />
              <div className="h-1 w-full rounded bg-[#292932]" />
              <div className="mt-auto h-6 rounded bg-[#E8A598]/15 border border-[#E8A598]/30" />
            </div>
          ))}
        </div>
        <ArrowRight className="w-5 h-5 text-[#E8A598] shrink-0" aria-hidden="true" />
        {/* Merged PDF sheet */}
        <div className="w-28 sm:w-32 h-36 sm:h-40 rounded-md bg-[#F4F4F5] p-3 grid grid-cols-2 grid-rows-2 gap-1.5 shadow-lg shrink-0" aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-[2px] bg-[#E5E7EB] border border-[#92929E]/50 flex items-center justify-center text-[10px] font-mono font-bold text-[#18181B]"
            >
              p{n}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'student-main') {
    return (
      <div className="relative h-56 sm:h-64 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center px-6 overflow-hidden">
        <div className="w-full max-w-[290px] rounded-xl bg-[#131318] border border-[#292932] p-4 shadow-lg space-y-3" aria-hidden="true">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#B8F36B]">assignment_final.pdf</span>
            <span className="text-[#6E6E7A]">READY</span>
          </div>
          <div className="space-y-1.5">
            {[
              { label: 'Cover_Page.pdf', tag: 'PDF' },
              { label: 'Lab_Output_01.png', tag: 'IMG' },
              { label: 'Source_Code.zip', tag: 'ZIP' },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#191920] border border-[#292932] text-[11px] font-mono"
              >
                <span className="text-[#F4F4F5] truncate">{row.label}</span>
                <span className="text-[#B8F36B] ml-2 shrink-0">{row.tag}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'compress') {
    return (
      <div className="h-28 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center gap-3 px-4" aria-hidden="true">
        <div className="w-16 h-16 rounded-md bg-[#0B0B0D] border border-[#292932] flex items-end justify-center pb-2 font-mono text-[10px] text-[#92929E]">
          4.2MB
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-[#6E6E7A]" />
        <div className="w-12 h-11 rounded-md bg-[#0B0B0D] border border-[#B8F36B]/45 flex items-end justify-center pb-1.5 font-mono text-[10px] text-[#B8F36B]">
          980K
        </div>
      </div>
    );
  }

  if (variant === 'handout') {
    return (
      <div className="h-28 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center px-4" aria-hidden="true">
        <div className="w-24 h-16 rounded bg-[#F4F4F5] p-1.5 grid grid-cols-2 grid-rows-2 gap-1 shadow">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="rounded-[1px] bg-[#E5E7EB] border border-[#92929E]/50 flex items-center justify-center text-[8px] font-mono font-bold text-[#18181B]">
              p{n}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'signature') {
    return (
      <div className="h-28 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center px-4" aria-hidden="true">
        <div className="w-32 h-14 rounded-md border border-dashed border-[#9B7BFF]/55 bg-[#0B0B0D] flex items-center justify-center px-3">
          <svg viewBox="0 0 120 36" className="w-full h-9">
            <path
              d="M 8 26 C 18 6, 26 28, 36 16 C 44 7, 50 28, 62 18 C 72 10, 80 24, 92 14 C 98 9, 104 20, 112 15"
              fill="none"
              stroke="#9B7BFF"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    );
  }

  if (variant === 'password') {
    return (
      <div className="h-28 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center px-4" aria-hidden="true">
        <div className="px-3.5 py-2.5 rounded-md bg-[#0B0B0D] border border-[#B8F36B]/45 font-mono text-xs tracking-wider text-[#B8F36B]">
          K9#mP2·xQ7!v
        </div>
      </div>
    );
  }

  // qr
  return (
    <div className="h-28 w-full bg-[#191920]/60 qb-hatch border-b border-[#292932] flex items-center justify-center px-4" aria-hidden="true">
      <div className="w-16 h-16 rounded-md bg-[#F4F4F5] p-1.5 grid grid-cols-5 grid-rows-5 gap-0.5 shadow">
        {[1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1].map(
          (on, i) => (
            <span
              key={i}
              className={on ? 'bg-[#0B0B0D] rounded-[1px]' : 'bg-transparent'}
            />
          )
        )}
      </div>
    </div>
  );
}

interface CategoryShowcaseConfig {
  index: string;
  category: ToolCategory;
  heading: string;
  tagline: string;
  mainId: string;
  mainArt: 'image-main' | 'pdf-main' | 'student-main';
  sideTop: Array<{ id: string; art: 'compress' | 'handout' | 'signature' | 'password' | 'qr' }>;
  sideBottomIds: string[];
  moreIds: string[];
}

const SHOWCASE_CONFIGS: CategoryShowcaseConfig[] = [
  {
    index: '01',
    category: 'pdf',
    heading: 'PDF tools',
    tagline: 'Organize, compress, annotate, sign, redact, convert, and inspect PDFs locally.',
    mainId: 'merge-pdf',
    mainArt: 'pdf-main',
    sideTop: [
      { id: 'pdf-handout', art: 'handout' },
      { id: 'compress-pdf', art: 'compress' },
    ],
    sideBottomIds: ['sign-pdf', 'split-pdf'],
    moreIds: ['organize-pdf', 'images-to-pdf', 'pdf-to-jpg', 'add-page-numbers'],
  },
  {
    index: '02',
    category: 'image',
    heading: 'Image tools',
    tagline: 'Compress, resize, crop, convert, clean signatures, and make passport photos locally.',
    mainId: 'passport-photo',
    mainArt: 'image-main',
    sideTop: [
      { id: 'signature-cleaner', art: 'signature' },
      { id: 'image-compressor', art: 'compress' },
    ],
    sideBottomIds: ['image-converter', 'image-resizer'],
    moreIds: ['image-cropper', 'image-rotator', 'image-metadata', 'exif-remover'],
  },
  {
    index: '03',
    category: 'student',
    heading: 'Student essentials',
    tagline: 'Assignment mergers, slide/DOCX tools, OCR, QR codes, passwords, and ZIP archives.',
    mainId: 'assignment-merger',
    mainArt: 'student-main',
    sideTop: [
      { id: 'password-generator', art: 'password' },
      { id: 'qr-generator', art: 'qr' },
    ],
    sideBottomIds: ['ocr-extract', 'word-counter'],
    moreIds: ['docx-to-pdf', 'pptx-to-pdf', 'file-size-checker', 'zip-creator'],
  },
];

interface CategoryBentoShowcaseProps {
  onOpenTool: (toolId: string) => void;
  onBrowseCategory: (category: ToolCategory) => void;
}

export function CategoryBentoShowcase({
  onOpenTool,
  onBrowseCategory,
}: CategoryBentoShowcaseProps) {
  return (
    <>
      {SHOWCASE_CONFIGS.map((cfg) => {
        const accent = CATEGORY_ACCENT[cfg.category];
        const totalInCategory = TOOLS.filter((t) => t.category === cfg.category).length;
        const mainTool = TOOL_BY_ID[cfg.mainId];
        const sideTopTools = cfg.sideTop
          .map((item) => ({ tool: TOOL_BY_ID[item.id], art: item.art }))
          .filter((entry) => Boolean(entry.tool));
        const sideBottomTools = cfg.sideBottomIds.map((id) => TOOL_BY_ID[id]).filter(Boolean);
        const moreTools = cfg.moreIds.map((id) => TOOL_BY_ID[id]).filter(Boolean);

        if (!mainTool) return null;

        return (
          <section key={cfg.category} className="py-12 border-t border-[#292932]">
            {/* Category header */}
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${accent.iconBg} ${accent.iconText}`}
                  >
                    {cfg.index}
                  </span>
                  <span className="text-xs text-[#92929E] font-medium">{accent.label}</span>
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.06] text-[#F4F4F5]">
                  {cfg.heading}
                </h2>
                <p className="text-sm text-[#92929E] mt-2 max-w-xl">{cfg.tagline}</p>
              </div>

              <button
                type="button"
                onClick={() => onBrowseCategory(cfg.category)}
                className="group inline-flex items-center gap-3 cursor-pointer shrink-0"
              >
                <span className="text-right">
                  <span className="block text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[#F4F4F5] leading-none">
                    {totalInCategory}
                  </span>
                  <span className="block text-[11px] text-[#92929E] mt-1">tools</span>
                </span>
                <span className="w-10 h-10 rounded-lg bg-[#131318] border border-[#292932] group-hover:border-[#9B7BFF]/70 group-hover:bg-[#191920] flex items-center justify-center text-[#F4F4F5] transition-colors">
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </span>
              </button>
            </div>

            {/* Bento showcase grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              {/* Big featured left card */}
              <button
                type="button"
                onClick={() => onOpenTool(mainTool.id)}
                className="lg:col-span-6 group rounded-2xl bg-[#131318] border border-[#292932] hover:border-[#393946] overflow-hidden text-left flex flex-col transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#292932] text-xs text-[#92929E]">
                  <span>{accent.label}</span>
                  <span>Featured</span>
                </div>
                <BentoArtwork variant={cfg.mainArt} />
                <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                      >
                        <ToolIcon name={mainTool.icon} className="w-4 h-4" />
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-[#F4F4F5]">
                        {mainTool.name}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-[#92929E] mt-2.5 leading-relaxed">
                      {mainTool.shortDesc}
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] group-hover:text-[#9B7BFF] transition-colors">
                      Open
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </button>

              {/* Right 2×2 sub-grid */}
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {sideTopTools.map(({ tool, art }) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool.id)}
                    className="group rounded-2xl bg-[#131318] border border-[#292932] hover:border-[#393946] overflow-hidden text-left flex flex-col transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#292932] text-[11px] text-[#92929E]">
                      <span>{accent.label}</span>
                      <span>Featured</span>
                    </div>
                    <BentoArtwork variant={art} />
                    <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-md ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                          >
                            <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                          </div>
                          <h3 className="text-sm font-bold text-[#F4F4F5] leading-snug">
                            {tool.name}
                          </h3>
                        </div>
                        <p className="text-xs text-[#92929E] mt-2 leading-relaxed line-clamp-2">
                          {tool.shortDesc}
                        </p>
                      </div>
                      <div className="flex justify-end">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5] group-hover:text-[#9B7BFF] transition-colors">
                          Open
                          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </button>
                ))}

                {sideBottomTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool.id)}
                    className="group rounded-2xl bg-[#131318] border border-[#292932] hover:border-[#393946] hover:bg-[#191920] p-4 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-9 h-9 rounded-lg ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0`}
                      >
                        <ToolIcon name={tool.icon} className="w-4 h-4" />
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#191920] border border-[#292932] text-[10px] font-mono text-[#92929E] shrink-0">
                        {getFormatHint(tool)}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#F4F4F5] leading-snug">
                        {tool.name}
                      </h3>
                      <p className="text-xs text-[#92929E] mt-1 leading-relaxed line-clamp-2">
                        {tool.shortDesc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom compact strip + All tools wide CTA */}
            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {moreTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool.id)}
                  className="group flex items-start gap-3 p-4 rounded-xl bg-[#131318] border border-[#292932] hover:border-[#393946] hover:bg-[#191920] text-left transition-colors cursor-pointer"
                >
                  <div
                    className={`w-9 h-9 rounded-lg ${accent.iconBg} ${accent.iconText} flex items-center justify-center shrink-0 mt-0.5`}
                  >
                    <ToolIcon name={tool.icon} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-[#92929E] mt-0.5 line-clamp-2 leading-relaxed">
                      {tool.shortDesc}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onBrowseCategory(cfg.category)}
              className="mt-3.5 w-full group flex items-center justify-between gap-4 px-5 py-4 rounded-xl bg-[#131318] border border-[#292932] hover:border-[#9B7BFF]/60 hover:bg-[#191920] text-left transition-colors cursor-pointer"
            >
              <span className="text-sm font-semibold text-[#F4F4F5]">
                All {totalInCategory} {accent.label} tools
              </span>
              <ArrowRight
                className="w-4 h-4 text-[#92929E] group-hover:text-[#F4F4F5] group-hover:translate-x-1 transition-all shrink-0"
                aria-hidden="true"
              />
            </button>
          </section>
        );
      })}
    </>
  );
}
