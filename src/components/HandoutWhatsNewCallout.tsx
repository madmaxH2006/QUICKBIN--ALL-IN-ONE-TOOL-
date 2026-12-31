import {
  ArrowRight,
  Banknote,
  Grid2x2,
  KeyRound,
  Lock,
  PenLine,
  ShieldCheck,
  Unlock,
  UserSquare2,
} from 'lucide-react';

export type CalloutToolId =
  | 'pdf-handout'
  | 'unlock-pdf'
  | 'signature-cleaner'
  | 'passport-photo'
  | 'password-generator';

interface HandoutWhatsNewCalloutProps {
  toolId: CalloutToolId;
  onOpenTool: (toolId: CalloutToolId) => void;
}

/**
 * Inline explanation panel rendered beside the hovered/active tool card
 * inside the expanding "Just added" shelf row.
 */
export function HandoutWhatsNewCallout({
  toolId,
  onOpenTool,
}: HandoutWhatsNewCalloutProps) {
  return (
    <div
      key={toolId}
      className="qb-side-detail flex-1 min-w-0 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-3 pt-4 lg:pt-0 lg:pl-1 border-t lg:border-t-0 border-dashed border-[#292932]"
    >
      {/* Horizontal animated marching-dot SVG arrow pointing right into the explanation */}
      <svg
        viewBox="0 0 46 28"
        fill="none"
        aria-hidden="true"
        className="hidden lg:block w-11 h-7 shrink-0 overflow-visible"
      >
        <circle cx="4" cy="14" r="3" fill="#B8F36B" />
        <circle
          cx="4"
          cy="14"
          r="5.5"
          stroke="#B8F36B"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M 8 14 C 20 8, 28 20, 39 14"
          stroke="#9B7BFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          className="qb-dash-arrow"
        />
        <path
          d="M 34 8 L 42 14 L 34 20"
          stroke="#B8F36B"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {toolId === 'pdf-handout' && (
        <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                What&apos;s new
              </span>
              <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
              <span className="text-[#92929E] truncate">N-up printable sheets</span>
            </div>
            <h3 className="text-[15px] font-bold text-[#F4F4F5] leading-snug">
              Print 2, 4, 6, or 9 pages on one sheet and cut printing costs.
            </h3>
            <p className="text-xs text-[#92929E] leading-relaxed line-clamp-3">
              Pack lecture slides onto crisp A4 or Letter grids with margins, thin borders, row/column order, and sheet numbers. Vector text stays razor-sharp and local.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-[11px] text-[#B8F36B] font-medium">
                <Banknote className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Saves up to 75% (4-up) or 89% (9-up)</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTool('pdf-handout');
                }}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
              >
                Open tool
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden xl:flex shrink-0 flex-col items-center gap-1.5 pr-1">
            <div className="flex items-center gap-2.5">
              <div className="flex flex-col items-center gap-1">
                <div className="relative w-10 h-12">
                  {[3, 2, 1, 0].map((idx) => (
                    <div
                      key={idx}
                      className="absolute inset-0 rounded-[2px] border border-[#393946] bg-[#191920] flex items-center justify-center text-[8px] font-mono text-[#92929E]"
                      style={{
                        transform: `translate(${idx * 1.5}px, ${-idx * 1.5}px)`,
                      }}
                    >
                      {idx === 0 ? '4 pgs' : ''}
                    </div>
                  ))}
                </div>
                <span className="text-[9px] font-mono text-[#6E6E7A]">Before</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
              <div className="flex flex-col items-center gap-1">
                <div className="w-14 h-[72px] rounded-[3px] border border-dashed border-[#9B7BFF]/80 bg-[#F4F4F5] p-1 grid grid-cols-2 grid-rows-2 gap-0.5 shadow-md">
                  {[1, 2, 3, 4].map((n, i) => (
                    <div
                      key={n}
                      className="qb-cell-anim rounded-[1px] bg-[#E5E7EB] border border-[#92929E]/60 flex items-center justify-center text-[8px] font-mono font-semibold text-[#18181B]"
                      style={{ animationDelay: `${80 + i * 55}ms` }}
                    >
                      p{n}
                    </div>
                  ))}
                </div>
                <span className="text-[9px] font-mono text-[#B8F36B] font-medium">1 sheet</span>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 text-[9px] font-mono text-[#92929E]">
              <Grid2x2 className="w-2.5 h-2.5 text-[#9B7BFF]" aria-hidden="true" />
              <span>2 / 4 / 6 / 9-up</span>
            </div>
          </div>
        </div>
      )}

      {toolId === 'unlock-pdf' && (
        <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                What&apos;s new
              </span>
              <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
              <span className="text-[#92929E] truncate">Local decryption</span>
            </div>
            <h3 className="text-[15px] font-bold text-[#F4F4F5] leading-snug">
              Remove PDF open passwords or print/copy locks in seconds.
            </h3>
            <p className="text-xs text-[#92929E] leading-relaxed line-clamp-3">
              Enter a password once to save a copy that opens without one. Permission-only locks clear automatically without a password — never uploaded anywhere.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-[11px] text-[#B8F36B] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>RC4 &amp; AES · password cleared right after</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTool('unlock-pdf');
                }}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
              >
                Open tool
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden xl:flex shrink-0 flex-col items-center gap-1.5 pr-1">
            <div className="flex items-center gap-2.5">
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-14 rounded-md border border-[#393946] bg-[#191920] flex flex-col items-center justify-center gap-1">
                  <Lock className="w-4 h-4 text-[#F4D35E]" aria-hidden="true" />
                  <span className="text-[8px] font-mono text-[#92929E]">••••</span>
                </div>
                <span className="text-[9px] font-mono text-[#6E6E7A]">Locked</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
              <div className="flex flex-col items-center gap-1">
                <div className="qb-cell-anim w-12 h-14 rounded-md border border-dashed border-[#B8F36B]/75 bg-[#B8F36B]/10 flex flex-col items-center justify-center gap-1">
                  <Unlock className="w-4 h-4 text-[#B8F36B]" aria-hidden="true" />
                  <span className="text-[8px] font-mono text-[#B8F36B] font-semibold">OPEN</span>
                </div>
                <span className="text-[9px] font-mono text-[#B8F36B] font-medium">Unlocked</span>
              </div>
            </div>
            <span className="text-[9px] font-mono text-[#92929E]">0 B uploaded</span>
          </div>
        </div>
      )}

      {toolId === 'signature-cleaner' && (
        <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                What&apos;s new
              </span>
              <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
              <span className="text-[#92929E] truncate">Transparent PNG export</span>
            </div>
            <h3 className="text-[15px] font-bold text-[#F4F4F5] leading-snug">
              Turn a phone photo of your signature into a crisp transparent PNG.
            </h3>
            <p className="text-xs text-[#92929E] leading-relaxed line-clamp-3">
              Removes gray paper shadows automatically, recolors ink to black, blue, or navy, trims extra whitespace, and hands off straight to Sign PDF.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-[11px] text-[#B8F36B] font-medium">
                <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Auto shadow removal · Transparent or white JPG</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTool('signature-cleaner');
                }}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
              >
                Open tool
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden xl:flex shrink-0 flex-col items-center gap-1.5 pr-1">
            <div className="flex items-center gap-2">
              <div className="flex flex-col items-center gap-1">
                <div className="w-16 h-12 rounded-md border border-[#393946] bg-[#9E9EA8] flex items-center justify-center p-1.5 shadow-inner">
                  <svg viewBox="0 0 80 28" className="w-full h-6" aria-hidden="true">
                    <path
                      d="M 4 20 C 12 4, 20 22, 28 12 C 36 4, 42 22, 52 14 C 60 7, 68 18, 76 11"
                      fill="none"
                      stroke="#3F3F46"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <span className="text-[9px] font-mono text-[#6E6E7A]">Paper photo</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
              <div className="flex flex-col items-center gap-1">
                <div
                  className="qb-cell-anim w-16 h-12 rounded-md border border-dashed border-[#9B7BFF]/80 flex items-center justify-center p-1.5"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #27272A 25%, transparent 25%), linear-gradient(-45deg, #27272A 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272A 75%), linear-gradient(-45deg, transparent 75%, #27272A 75%)',
                    backgroundSize: '8px 8px',
                    backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
                    backgroundColor: '#18181B',
                  }}
                >
                  <svg viewBox="0 0 80 28" className="w-full h-6" aria-hidden="true">
                    <path
                      d="M 4 20 C 12 4, 20 22, 28 12 C 36 4, 42 22, 52 14 C 60 7, 68 18, 76 11"
                      fill="none"
                      stroke="#B8F36B"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <span className="text-[9px] font-mono text-[#B8F36B] font-medium">Clean PNG</span>
              </div>
            </div>
            <span className="text-[9px] font-mono text-[#92929E]">Handoff to Sign PDF</span>
          </div>
        </div>
      )}

      {toolId === 'passport-photo' && (
        <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                What&apos;s new
              </span>
              <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
              <span className="text-[#92929E] truncate">300 DPI print presets</span>
            </div>
            <h3 className="text-[15px] font-bold text-[#F4F4F5] leading-snug">
              Exact exam &amp; passport sizes — or a printable photo sheet to cut.
            </h3>
            <p className="text-xs text-[#92929E] leading-relaxed line-clamp-3">
              Drag and zoom with head/eye guides for India/Passport (35×45 mm), Exam Admit Card, US Visa (2×2 in), or Square. Tile onto 4×6 in or A4 with cut lines.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-[11px] text-[#B8F36B] font-medium">
                <UserSquare2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Single photo or 4×6 / A4 sheet at 300 DPI</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTool('passport-photo');
                }}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
              >
                Open tool
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden xl:flex shrink-0 flex-col items-center gap-1.5 pr-1">
            <div className="flex items-center gap-2">
              <div className="flex flex-col items-center gap-1">
                <div className="relative w-11 h-14 rounded border border-[#9B7BFF]/70 bg-[#191920] flex flex-col items-center justify-center overflow-hidden">
                  <div className="w-3.5 h-3.5 rounded-full bg-[#C4B0FF]/80 mb-0.5" />
                  <div className="w-6 h-4 rounded-t-full bg-[#9B7BFF]/70" />
                  <div className="absolute inset-x-0 top-[42%] border-t border-dashed border-[#B8F36B]/80" />
                </div>
                <span className="text-[9px] font-mono text-[#6E6E7A]">35×45</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
              <div className="flex flex-col items-center gap-1">
                <div className="w-16 h-14 rounded-[3px] border border-dashed border-[#9B7BFF]/80 bg-[#F4F4F5] p-1 grid grid-cols-3 grid-rows-2 gap-0.5">
                  {[1, 2, 3, 4, 5, 6].map((n, i) => (
                    <div
                      key={n}
                      className="qb-cell-anim rounded-[1px] border border-dashed border-[#92929E]/70 bg-[#E5E7EB] flex flex-col items-center justify-end overflow-hidden"
                      style={{ animationDelay: `${60 + i * 45}ms` }}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-[#6E6E7A]/70 mb-[1px]" />
                      <div className="w-3 h-1.5 rounded-t-full bg-[#393946]/80" />
                    </div>
                  ))}
                </div>
                <span className="text-[9px] font-mono text-[#B8F36B] font-medium">Sheet</span>
              </div>
            </div>
            <span className="text-[9px] font-mono text-[#92929E]">With cut lines</span>
          </div>
        </div>
      )}

      {toolId === 'password-generator' && (
        <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                What&apos;s new
              </span>
              <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
              <span className="text-[#92929E] truncate">Offline Web Crypto</span>
            </div>
            <h3 className="text-[15px] font-bold text-[#F4F4F5] leading-snug">
              Generate unguessable passwords, API keys, UUIDs, and passphrases.
            </h3>
            <p className="text-xs text-[#92929E] leading-relaxed line-clamp-3">
              Powered by <code className="font-mono text-[#F4F4F5]">crypto.getRandomValues</code> with rejection sampling. Generate single or batch secrets in Hex, Base64URL, UUID v4, or word passphrases with live entropy.
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-[11px] text-[#B8F36B] font-medium">
                <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Nothing logged, stored, or sent online</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTool('password-generator');
                }}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
              >
                Open tool
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden xl:flex shrink-0 flex-col items-center gap-1.5 pr-1">
            <div className="qb-cell-anim rounded-lg border border-dashed border-[#B8F36B]/65 bg-[#0B0B0D] px-3.5 py-2.5 space-y-1.5 w-[166px]">
              <div className="flex items-center justify-between text-[9px] font-mono text-[#92929E]">
                <span>Web Crypto</span>
                <span className="text-[#B8F36B]">~118 bits</span>
              </div>
              <p className="font-mono text-xs tracking-wider text-[#B8F36B] font-semibold">
                K9#mP2·xQ7!v
              </p>
              <div className="h-1.5 rounded-full bg-[#191920] overflow-hidden">
                <div className="h-full w-[92%] bg-[#B8F36B]" />
              </div>
            </div>
            <span className="text-[9px] font-mono text-[#92929E]">
              Password · Token · UUID
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
