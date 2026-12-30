import { useEffect, useRef, useState } from 'react';
import { Coffee, ExternalLink } from 'lucide-react';

/** Replace this placeholder URL with your real Buy Me a Coffee link. */
const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/your-username';

const QUIPS = [
  'Hey there!',
  'Coffee time!',
  'Still free!',
  'No limits!',
];

export function CoffeeCompanionSection() {
  const [jumping, setJumping] = useState(false);
  const [quipIndex, setQuipIndex] = useState<number | null>(null);
  const [sparkleKey, setSparkleKey] = useState(0);
  const [taps, setTaps] = useState(0);
  const jumpTimerRef = useRef<number | null>(null);
  const quipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
      if (quipTimerRef.current) window.clearTimeout(quipTimerRef.current);
    };
  }, []);

  const handleCharacterInteract = () => {
    setJumping(false);
    // Restart jump animation reliably on rapid taps
    window.requestAnimationFrame(() => {
      setJumping(true);
      setSparkleKey((k) => k + 1);
    });
    setTaps((prev) => prev + 1);
    setQuipIndex((prev) => (prev === null ? 0 : (prev + 1) % QUIPS.length));

    if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    jumpTimerRef.current = window.setTimeout(() => setJumping(false), 580);

    if (quipTimerRef.current) window.clearTimeout(quipTimerRef.current);
    quipTimerRef.current = window.setTimeout(() => setQuipIndex(null), 2400);
  };

  return (
    <section
      aria-label="Support QUICKBIN"
      className="mt-6 rounded-lg bg-[#131318] border border-[#292932] overflow-hidden"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 p-4 sm:p-5">
        {/* Interactive pixel character mini-stage */}
        <div className="qb-stage relative w-full md:w-[308px] lg:w-[340px] h-[148px] rounded-md bg-[#0B0B0D] border border-[#292932] overflow-hidden shrink-0 select-none">
          {/* Subtle dotted pixel floor line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 bottom-3 h-px border-b border-dashed border-[#292932]"
          />

          {/* Subtle coffee cup goal on right edge of the mini-stage */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-5 bottom-3.5 flex flex-col items-center"
          >
            <div className="flex items-end gap-1 h-4 mb-0.5">
              <span className="qb-steam-1 w-0.5 h-2.5 rounded-full bg-[#F4D35E]/60" />
              <span className="qb-steam-2 w-0.5 h-3 rounded-full bg-[#F4D35E]/45" />
            </div>
            <div className="w-7 h-7 rounded bg-[#191920] border border-[#F4D35E]/35 flex items-center justify-center text-[#F4D35E]">
              <Coffee className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Patrol track for the pixel character */}
          <div className="absolute left-4 bottom-2.5 w-[84px] sm:w-[92px]">
            <div className="qb-patrol">
              {/* Interactive speech bubble */}
              {quipIndex !== null && (
                <div
                  role="status"
                  aria-live="polite"
                  className="qb-bubble pointer-events-none absolute left-1/2 -top-6 z-20 px-2.5 py-1 rounded bg-[#191920] border border-[#9B7BFF]/45 text-[11px] font-medium text-[#F4F4F5] whitespace-nowrap"
                >
                  {QUIPS[quipIndex]}
                </div>
              )}

              {/* Pixel sparkles on click/tap */}
              {sparkleKey > 0 && jumping && (
                <div
                  key={sparkleKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center"
                >
                  <span
                    style={{ ['--sx' as string]: '-22px', ['--sy' as string]: '-20px' }}
                    className="qb-sparkle absolute w-1.5 h-1.5 bg-[#F4D35E]"
                  />
                  <span
                    style={{ ['--sx' as string]: '20px', ['--sy' as string]: '-24px' }}
                    className="qb-sparkle absolute w-1.5 h-1.5 bg-[#B8F36B]"
                  />
                  <span
                    style={{ ['--sx' as string]: '2px', ['--sy' as string]: '-30px' }}
                    className="qb-sparkle absolute w-1.5 h-1.5 bg-[#9B7BFF]"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleCharacterInteract}
                aria-label="Interact with the QUICKBIN pixel character"
                title="Click me!"
                className="relative block mx-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9B7BFF] rounded-sm bg-transparent border-0 p-0"
              >
                <div className={jumping ? 'qb-jump' : 'qb-hop'}>
                  <div className="qb-face">
                    <img
                      src="/assets/aistudio/Minecraft_Chibi_Girl_in_Striped_Sweater_a2178de7.png"
                      alt="QUICKBIN pixel character"
                      draggable={false}
                      style={{ imageRendering: 'pixelated' }}
                      className="block w-[82px] h-[85px] sm:w-[88px] sm:h-[91px] object-contain"
                    />
                  </div>
                </div>
              </button>

              {/* Grounded elliptical shadow */}
              <div
                aria-hidden="true"
                className="qb-shadow pointer-events-none mx-auto -mt-1 w-12 h-1.5 rounded-full bg-black"
              />
            </div>
          </div>
        </div>

        {/* Compact copy & CTA */}
        <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-[15px] sm:text-base font-semibold text-[#F4F4F5] leading-snug">
              Buy me a coffee ☕ if you&apos;re enjoying QUICKBIN!
            </h2>
            <p className="text-xs sm:text-[13px] text-[#92929E] leading-relaxed">
              QUICKBIN stays free with zero logins or watermarks. Tap the character for a hop — or fuel future tools with a coffee.
            </p>
            {taps > 0 && (
              <p className="text-[11px] font-mono tabular-nums text-[#B8F36B]">
                Hops triggered: {taps}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
            <a
              href={BUY_ME_A_COFFEE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-10 px-4.5 rounded-md bg-[#F4D35E] hover:bg-[#F7DF80] text-[#0B0B0D] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Coffee className="w-4 h-4" aria-hidden="true" />
              Buy Me a Coffee
              <ExternalLink className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
            </a>
            <span className="text-[11px] text-[#6E6E7A] whitespace-nowrap">
              Optional · Always free to use
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
