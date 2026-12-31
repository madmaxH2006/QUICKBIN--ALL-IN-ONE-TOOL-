import { ArrowRight, Banknote, Grid2x2 } from 'lucide-react';

interface HandoutWhatsNewCalloutProps {
  open: boolean;
  onOpenTool: () => void;
  onKeepOpen: () => void;
  onRelease: () => void;
}

/**
 * Animated dotted-line margin callout anchored beneath the PDF Handout Maker card.
 * The SVG connector arrow is rendered directly from the card wrapper so it connects
 * pixel-precisely to this box's top dashed border on every screen size.
 */
export function HandoutWhatsNewCallout({
  open,
  onOpenTool,
  onKeepOpen,
  onRelease,
}: HandoutWhatsNewCalloutProps) {
  return (
    <div
      className={`col-span-full order-2 sm:order-3 lg:order-2 transition-all duration-300 ease-out overflow-hidden ${
        open ? 'max-h-[480px] opacity-100 pt-10 px-1 pb-1' : 'max-h-0 opacity-0 pt-0 px-1 pb-0 pointer-events-none'
      }`}
      onMouseEnter={onKeepOpen}
      onMouseLeave={onRelease}
      aria-hidden={!open}
    >
      {/* Dotted margin annotation box */}
      <div
        className={`relative rounded-lg border-2 border-dashed border-[#9B7BFF]/75 bg-[#131318]/95 p-5 sm:p-6 ${
          open ? 'qb-callout-panel' : ''
        }`}
      >
        {/* Corner drafting dots for notebook-margin look */}
        <span
          className="w-2 h-2 rounded-full bg-[#B8F36B] absolute -top-1 -left-1"
          aria-hidden="true"
        />
        <span
          className="w-2 h-2 rounded-full bg-[#9B7BFF] absolute -top-1 -right-1"
          aria-hidden="true"
        />
        <span
          className="w-2 h-2 rounded-full bg-[#9B7BFF] absolute -bottom-1 -left-1"
          aria-hidden="true"
        />
        <span
          className="w-2 h-2 rounded-full bg-[#B8F36B] absolute -bottom-1 -right-1"
          aria-hidden="true"
        />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Copy column */}
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                New updated tool
              </span>
              <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
              <span className="text-[#F4F4F5] font-medium">PDF Handout Maker</span>
            </div>

            <h3 className="text-base sm:text-lg font-bold text-[#F4F4F5] leading-snug">
              Print 2, 4, 6, or 9 pages on a single sheet — and save real money on note printing.
            </h3>

            <p className="text-xs sm:text-sm text-[#92929E] leading-relaxed">
              Instead of paying to print every lecture slide on its own sheet, pack them cleanly onto crisp A4 or Letter handout grids with custom margins, thin borders, row/column order, and optional sheet numbers. Vector text stays razor-sharp and nothing ever leaves your browser.
            </p>

            {/* Highlighted savings strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-xs text-[#B8F36B] font-medium">
                <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cuts note printing costs by up to 75% (4-up) or 89% (9-up)</span>
              </div>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={onOpenTool}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
              >
                Open PDF Handout Maker
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Animated miniature 4-up grid demonstration */}
          <div className="shrink-0 flex flex-col items-center gap-2 self-start md:self-center">
            <div className="flex items-center gap-3">
              {/* 4 stacked single pages */}
              <div className="flex flex-col items-center gap-1">
                <div className="relative w-11 h-14">
                  {[3, 2, 1, 0].map((idx) => (
                    <div
                      key={idx}
                      className="absolute inset-0 rounded-[2px] border border-[#393946] bg-[#191920] flex items-center justify-center text-[9px] font-mono text-[#92929E]"
                      style={{
                        transform: `translate(${idx * 2}px, ${-idx * 2}px)`,
                      }}
                    >
                      {idx === 0 ? '4 pgs' : ''}
                    </div>
                  ))}
                </div>
                <span className="text-[10px] font-mono text-[#6E6E7A]">Before</span>
              </div>

              <ArrowRight className="w-4 h-4 text-[#B8F36B]" aria-hidden="true" />

              {/* 1 compact 4-up sheet */}
              <div className="flex flex-col items-center gap-1">
                <div className="w-16 h-20 rounded-[3px] border border-dashed border-[#9B7BFF]/80 bg-[#F4F4F5] p-1.5 grid grid-cols-2 grid-rows-2 gap-1 shadow-md">
                  {[1, 2, 3, 4].map((n, i) => (
                    <div
                      key={n}
                      className={`rounded-[1px] bg-[#E5E7EB] border border-[#92929E]/60 flex items-center justify-center text-[9px] font-mono font-semibold text-[#18181B] ${
                        open ? 'qb-cell-anim' : ''
                      }`}
                      style={{ animationDelay: `${120 + i * 75}ms` }}
                    >
                      p{n}
                    </div>
                  ))}
                </div>
                <span className="text-[10px] font-mono text-[#B8F36B] font-medium">
                  1 sheet
                </span>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 text-[10px] font-mono text-[#92929E]">
              <Grid2x2 className="w-3 h-3 text-[#9B7BFF]" aria-hidden="true" />
              <span>2 / 4 / 6 / 9-up layouts</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
