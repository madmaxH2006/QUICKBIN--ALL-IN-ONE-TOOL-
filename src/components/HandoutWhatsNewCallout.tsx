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
  activeTool: CalloutToolId | null;
  onOpenTool: (toolId: CalloutToolId) => void;
  onKeepOpen: () => void;
  onRelease: () => void;
}

const CALLOUT_ORDER_BY_TOOL: Record<CalloutToolId, string> = {
  'pdf-handout': 'order-2 sm:order-3 lg:order-2',
  'unlock-pdf': 'order-4 sm:order-3 lg:order-2',
  'signature-cleaner': 'order-6 sm:order-6 lg:order-2',
  'passport-photo': 'order-8 sm:order-6 lg:order-2',
  'password-generator': 'order-10 sm:order-8 lg:order-2',
};

/**
 * Animated dotted-line margin callout anchored beneath the active card row in "Just added".
 * Renders tailored info and a miniature visual preview for every tool in the row.
 */
export function HandoutWhatsNewCallout({
  activeTool,
  onOpenTool,
  onKeepOpen,
  onRelease,
}: HandoutWhatsNewCalloutProps) {
  const open = activeTool !== null;
  const orderClass = activeTool
    ? CALLOUT_ORDER_BY_TOOL[activeTool]
    : 'order-2 sm:order-3 lg:order-2';

  return (
    <div
      className={`col-span-full ${orderClass} transition-all duration-300 ease-out overflow-hidden ${
        open
          ? 'max-h-[480px] opacity-100 pt-10 px-1 pb-1'
          : 'max-h-0 opacity-0 pt-0 px-1 pb-0 pointer-events-none'
      }`}
      onMouseEnter={onKeepOpen}
      onMouseLeave={onRelease}
      aria-hidden={!open}
    >
      {/* Dotted margin annotation box */}
      <div
        key={activeTool ?? 'closed'}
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

        {activeTool === 'unlock-pdf' && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                  New updated tool
                </span>
                <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
                <span className="text-[#F4F4F5] font-medium">Unlock PDF</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#F4F4F5] leading-snug">
                Remove PDF open passwords or print/copy locks in seconds — completely offline.
              </h3>
              <p className="text-xs sm:text-sm text-[#92929E] leading-relaxed">
                Drop a password-protected PDF, enter its password once, and save a clean copy that opens without asking again. Permission-only locks are cleared automatically with no password required — and your file and password never leave your browser.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-xs text-[#B8F36B] font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Supports RC4 &amp; AES PDFs · password cleared right after unlock</span>
                </div>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => onOpenTool('unlock-pdf')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
                >
                  Open Unlock PDF
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center gap-2 self-start md:self-center">
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center gap-1">
                  <div className="w-14 h-16 rounded-md border border-[#393946] bg-[#191920] flex flex-col items-center justify-center gap-1">
                    <Lock className="w-5 h-5 text-[#F4D35E]" aria-hidden="true" />
                    <span className="text-[9px] font-mono text-[#92929E]">••••</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#6E6E7A]">Locked</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#B8F36B]" aria-hidden="true" />
                <div className="flex flex-col items-center gap-1">
                  <div className="qb-cell-anim w-14 h-16 rounded-md border border-dashed border-[#B8F36B]/75 bg-[#B8F36B]/10 flex flex-col items-center justify-center gap-1 shadow-md">
                    <Unlock className="w-5 h-5 text-[#B8F36B]" aria-hidden="true" />
                    <span className="text-[9px] font-mono text-[#B8F36B] font-semibold">OPEN</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#B8F36B] font-medium">
                    Unlocked
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-[#92929E]">
                0 B uploaded · browser-only
              </span>
            </div>
          </div>
        )}

        {activeTool === 'signature-cleaner' && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                  New updated tool
                </span>
                <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
                <span className="text-[#F4F4F5] font-medium">Signature Background Cleaner</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#F4F4F5] leading-snug">
                Turn a phone photo of your signature into a crisp transparent PNG in one click.
              </h3>
              <p className="text-xs sm:text-sm text-[#92929E] leading-relaxed">
                Automatically removes gray paper shadows from handwritten signatures, lets you recolor ink to pure black, royal blue, or dark navy, trims extra whitespace, and hands the finished signature straight off to Sign PDF or exam forms.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-xs text-[#B8F36B] font-medium">
                  <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Auto shadow removal · Transparent PNG or crisp white JPG</span>
                </div>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => onOpenTool('signature-cleaner')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
                >
                  Open Signature Cleaner
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center gap-2 self-start md:self-center">
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center gap-1">
                  <div className="w-20 h-14 rounded-md border border-[#393946] bg-[#9E9EA8] flex items-center justify-center p-2 shadow-inner">
                    <svg viewBox="0 0 80 28" className="w-full h-7" aria-hidden="true">
                      <path
                        d="M 4 20 C 12 4, 20 22, 28 12 C 36 4, 42 22, 52 14 C 60 7, 68 18, 76 11"
                        fill="none"
                        stroke="#3F3F46"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <span className="text-[10px] font-mono text-[#6E6E7A]">Paper photo</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#B8F36B]" aria-hidden="true" />
                <div className="flex flex-col items-center gap-1">
                  <div
                    className="qb-cell-anim w-20 h-14 rounded-md border border-dashed border-[#9B7BFF]/80 flex items-center justify-center p-2"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #27272A 25%, transparent 25%), linear-gradient(-45deg, #27272A 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272A 75%), linear-gradient(-45deg, transparent 75%, #27272A 75%)',
                      backgroundSize: '10px 10px',
                      backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                      backgroundColor: '#18181B',
                    }}
                  >
                    <svg viewBox="0 0 80 28" className="w-full h-7" aria-hidden="true">
                      <path
                        d="M 4 20 C 12 4, 20 22, 28 12 C 36 4, 42 22, 52 14 C 60 7, 68 18, 76 11"
                        fill="none"
                        stroke="#B8F36B"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <span className="text-[10px] font-mono text-[#B8F36B] font-medium">
                    Clean PNG
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-[#92929E]">
                One-click handoff to Sign PDF
              </span>
            </div>
          </div>
        )}

        {activeTool === 'passport-photo' && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                  New updated tool
                </span>
                <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
                <span className="text-[#F4F4F5] font-medium">Passport / ID Photo Maker</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#F4F4F5] leading-snug">
                Exact 300 DPI exam &amp; passport sizes — or a printable photo sheet ready to cut.
              </h3>
              <p className="text-xs sm:text-sm text-[#92929E] leading-relaxed">
                Drag and zoom your portrait inside head &amp; eye alignment guides for India/Passport (35×45 mm), Exam Admit Card, US Visa (2×2 in), Stamp, or Square presets. Export one JPG sized for portals or tile multiple copies onto a 4×6 in / A4 print sheet with scissor cut lines.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-xs text-[#B8F36B] font-medium">
                  <UserSquare2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Skip studio fees · tile copies on 4×6 or A4 sheet at 300 DPI</span>
                </div>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => onOpenTool('passport-photo')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
                >
                  Open Passport Photo Maker
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center gap-2 self-start md:self-center">
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center gap-1">
                  <div className="relative w-12 h-16 rounded border border-[#9B7BFF]/70 bg-[#191920] flex flex-col items-center justify-center overflow-hidden">
                    <div className="w-4 h-4 rounded-full bg-[#C4B0FF]/80 mb-0.5" />
                    <div className="w-7 h-5 rounded-t-full bg-[#9B7BFF]/70" />
                    <div className="absolute inset-x-0 top-[42%] border-t border-dashed border-[#B8F36B]/80" />
                  </div>
                  <span className="text-[10px] font-mono text-[#6E6E7A]">35×45 mm</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#B8F36B]" aria-hidden="true" />
                <div className="flex flex-col items-center gap-1">
                  <div className="w-20 h-16 rounded-[3px] border border-dashed border-[#9B7BFF]/80 bg-[#F4F4F5] p-1 grid grid-cols-3 grid-rows-2 gap-1">
                    {[1, 2, 3, 4, 5, 6].map((n, i) => (
                      <div
                        key={n}
                        className="qb-cell-anim rounded-[1px] border border-dashed border-[#92929E]/70 bg-[#E5E7EB] flex flex-col items-center justify-end overflow-hidden"
                        style={{ animationDelay: `${80 + i * 50}ms` }}
                      >
                        <div className="w-2 h-2 rounded-full bg-[#6E6E7A]/70 mb-[1px]" />
                        <div className="w-3.5 h-2 rounded-t-full bg-[#393946]/80" />
                      </div>
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-[#B8F36B] font-medium">
                    Print sheet
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-[#92929E]">
                Single photo or cut-line grid
              </span>
            </div>
          </div>
        )}

        {activeTool === 'password-generator' && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="text-[#9B7BFF] uppercase tracking-wider font-semibold">
                  New updated tool
                </span>
                <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
                <span className="text-[#F4F4F5] font-medium">Password &amp; Token Generator</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#F4F4F5] leading-snug">
                Generate unguessable passwords, API keys, UUIDs, and passphrases — zero tracking.
              </h3>
              <p className="text-xs sm:text-sm text-[#92929E] leading-relaxed">
                Uses your browser&apos;s Web Crypto API (<code className="font-mono text-[#F4F4F5]">crypto.getRandomValues</code>) with rejection sampling for unbiased randomness. Generate single or batch secrets in Hex, Base64URL, Alphanumeric, UUID v4, or easy-to-type word passphrases with live entropy strength.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-xs text-[#B8F36B] font-medium">
                  <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Nothing logged, stored, or sent over the network</span>
                </div>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => onOpenTool('password-generator')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
                >
                  Open Generator
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center gap-2 self-start md:self-center">
              <div className="qb-cell-anim rounded-lg border border-dashed border-[#B8F36B]/65 bg-[#0B0B0D] px-4 py-3 space-y-2 min-w-[200px]">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#92929E]">
                  <span>Web Crypto</span>
                  <span className="text-[#B8F36B]">~118 bits</span>
                </div>
                <p className="font-mono text-sm tracking-wider text-[#B8F36B] font-semibold">
                  K9#mP2·xQ7!v
                </p>
                <div className="h-1.5 rounded-full bg-[#191920] overflow-hidden">
                  <div className="h-full w-[92%] bg-[#B8F36B]" />
                </div>
              </div>
              <span className="text-[10px] font-mono text-[#92929E]">
                Password · Token · UUID · Phrase
              </span>
            </div>
          </div>
        )}

        {(activeTool === 'pdf-handout' || activeTool === null) && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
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

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-[#B8F36B]/55 bg-[#B8F36B]/10 text-xs text-[#B8F36B] font-medium">
                  <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Cuts note printing costs by up to 75% (4-up) or 89% (9-up)</span>
                </div>
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => onOpenTool('pdf-handout')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5] hover:text-[#9B7BFF] transition-colors cursor-pointer"
                >
                  Open PDF Handout Maker
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="shrink-0 flex flex-col items-center gap-2 self-start md:self-center">
              <div className="flex items-center gap-3">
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
        )}
      </div>
    </div>
  );
}
