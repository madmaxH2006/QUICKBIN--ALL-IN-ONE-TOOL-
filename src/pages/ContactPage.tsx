import { useState } from 'react';
import { ArrowLeft, Check, Copy, Mail } from 'lucide-react';
import type { RouteState } from '../types';

interface ContactPageProps {
  onNavigate: (next: RouteState) => void;
}

const DEV_EMAIL = 'harini2006rk@gmail.com';

export function ContactPage({ onNavigate }: ContactPageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard.writeText(DEV_EMAIL);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <button
        type="button"
        onClick={() => onNavigate({ view: 'home' })}
        className="inline-flex items-center gap-1.5 text-xs text-[#92929E] hover:text-[#F4F4F5] transition-colors mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to home
      </button>

      {/* Grid notebook sheet */}
      <article
        aria-label="Developer notebook and contact details"
        className="relative rounded-lg border border-[#292932] bg-[#131318] overflow-hidden shadow-xl"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(155, 123, 255, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(155, 123, 255, 0.08) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* Left binder holes column */}
        <div
          aria-hidden="true"
          className="hidden sm:flex flex-col justify-between items-center absolute inset-y-0 left-0 w-11 py-8 border-r border-[#F4D35E]/25 bg-[#0E0E13]/80"
        >
          {Array.from({ length: 7 }).map((_, i) => (
            <span
              key={i}
              className="w-3.5 h-3.5 rounded-full bg-[#0B0B0D] border border-[#292932]"
            />
          ))}
        </div>

        {/* Notebook page content */}
        <div className="sm:pl-18 pr-5 sm:pr-10 pl-5 py-8 sm:py-10 space-y-8">
          {/* Notebook header */}
          <header className="flex flex-col-reverse sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-dashed border-[#292932]">
            <div className="space-y-2">
              <p className="font-mono text-[11px] text-[#F4D35E] tracking-[0.04em]">
                Notebook · Contact · Sheet 01
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
                About the dev
              </h1>
            </div>

            <img
              src="/assets/aistudio/Minecraft_Chibi_Girl_in_Striped_Sweater_a2178de7.png"
              alt="Harini Ramkarthik pixel character"
              draggable={false}
              style={{ imageRendering: 'pixelated' }}
              className="w-20 h-20 sm:w-22 sm:h-22 object-contain shrink-0 select-none self-start sm:self-end"
            />
          </header>

          {/* Notebook fields */}
          <div className="space-y-7">
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] text-[#92929E]">Name</p>
              <p className="text-xl sm:text-2xl font-semibold text-[#F4F4F5] tracking-[-0.01em]">
                Harini Ramkarthik
              </p>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] text-[#92929E]">What the dev says</p>
              <div className="rounded-md bg-[#0B0B0D]/75 border border-[#292932] px-4 py-4 sm:px-5 space-y-1.5">
                <p className="text-[15px] sm:text-base text-[#F4F4F5] leading-relaxed font-mono">
                  currently mining XP, fixing bugs &amp; dodging deadlines
                </p>
                <p className="text-[15px] sm:text-base text-[#B8F36B] leading-relaxed font-mono">
                  QUICKBIN is my little side quest.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-dashed border-[#292932]">
              <p className="font-mono text-[11px] text-[#92929E]">Contact · Mail to me</p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <a
                  href={`mailto:${DEV_EMAIL}`}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4.5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] text-[#0B0B0D] text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  {DEV_EMAIL}
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-md bg-[#191920] border border-[#292932] hover:border-[#393946] text-xs font-medium text-[#F4F4F5] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#B8F36B]" aria-hidden="true" />
                      <span className="text-[#B8F36B]">Copied email</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#92929E]" aria-hidden="true" />
                      <span>Copy address</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <footer className="pt-4 border-t border-dashed border-[#292932] flex items-center justify-between text-[11px] font-mono text-[#6E6E7A]">
            <span>Found a bug or have a tool idea? Drop a mail.</span>
            <span>QUICKBIN</span>
          </footer>
        </div>
      </article>
    </div>
  );
}
