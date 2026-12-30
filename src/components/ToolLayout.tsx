import type { ReactNode } from 'react';
import { AlertTriangle, ChevronRight, ShieldCheck, Star } from 'lucide-react';
import { CATEGORY_LABELS, PDF_SUBGROUP_LABELS, TOOL_BY_ID } from '../data/tools';
import type { RouteState, ToolDefinition } from '../types';
import { ToolIcon } from './icons';

interface ToolLayoutProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onNavigate: (next: RouteState) => void;
  children: ReactNode;
}

export function ToolLayout({
  tool,
  isFavorite,
  onToggleFavorite,
  onNavigate,
  children,
}: ToolLayoutProps) {
  const related = tool.relatedIds.map((id) => TOOL_BY_ID[id]).filter(Boolean);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#92929E] mb-6 flex-wrap">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'home' })}
          className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-[#6E6E7A]" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onNavigate({ view: 'directory', category: tool.category })}
          className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          {CATEGORY_LABELS[tool.category]}
        </button>
        {tool.subgroup && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-[#6E6E7A]" aria-hidden="true" />
            <span>{PDF_SUBGROUP_LABELS[tool.subgroup]}</span>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-[#6E6E7A]" aria-hidden="true" />
        <span className="text-[#F4F4F5]">{tool.name}</span>
      </nav>

      {/* Tool heading */}
      <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#292932]">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-[#131318] border border-[#292932] flex items-center justify-center text-[#9B7BFF] shrink-0">
              <ToolIcon name={tool.icon} className="w-4.5 h-4.5" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
              {tool.name}
            </h1>
          </div>
          <p className="text-sm sm:text-[15px] text-[#92929E] leading-relaxed">
            {tool.description}
          </p>
          <div className="flex items-center gap-2 text-xs pt-1 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[#B8F36B]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {tool.processingMode === 'local'
                ? 'Processed locally in your browser'
                : 'Runs locally with format limitations'}
            </span>
            <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
            <span className="text-[#92929E]">No watermarks</span>
            <span className="text-[#6E6E7A]" aria-hidden="true">·</span>
            <span className="text-[#92929E]">Free forever</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(tool.id)}
          className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isFavorite
              ? 'bg-[#F4D35E]/10 border-[#F4D35E]/40 text-[#F4D35E]'
              : 'bg-[#131318] border-[#292932] text-[#92929E] hover:text-[#F4F4F5] hover:border-[#393946]'
          }`}
          aria-pressed={isFavorite}
        >
          <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
          {isFavorite ? 'Favorited' : 'Save favorite'}
        </button>
      </header>

      {/* Honest limitation banner when applicable */}
      {tool.limitationNote && (
        <div className="mt-6 flex items-start gap-2.5 p-3.5 rounded-md bg-[#F4D35E]/8 border border-[#F4D35E]/25 text-xs text-[#F4D35E] leading-relaxed">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{tool.limitationNote}</p>
        </div>
      )}

      {/* Working area */}
      <div className="mt-7">{children}</div>

      {/* Related tools */}
      {related.length > 0 && (
        <section className="mt-14 pt-8 border-t border-[#292932]">
          <h2 className="text-sm font-semibold text-[#F4F4F5] mb-4">Related tools</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate({ view: 'tool', toolId: item.id })}
                className="flex items-start gap-3 p-4 rounded-lg bg-[#131318] border border-[#292932] hover:border-[#393946] text-left transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-md bg-[#191920] border border-[#292932] flex items-center justify-center text-[#9B7BFF] shrink-0">
                  <ToolIcon name={item.icon} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F4F4F5]">{item.name}</p>
                  <p className="text-xs text-[#92929E] mt-0.5 line-clamp-2">{item.shortDesc}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
