import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock, Search, X } from 'lucide-react';
import { CATEGORY_LABELS, TOOL_BY_ID, searchTools } from '../data/tools';
import type { ToolCategory } from '../types';
import { ToolIcon } from './icons';

interface CommandSearchProps {
  open: boolean;
  recentIds: string[];
  onClose: () => void;
  onSelectTool: (toolId: string) => void;
}

export function CommandSearch({ open, recentIds, onClose, onSelectTool }: CommandSearchProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ToolCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    if (!query.trim() && category === 'all') {
      const recents = recentIds.map((id) => TOOL_BY_ID[id]).filter(Boolean);
      const rest = searchTools('', 'all').filter((t) => !recentIds.includes(t.id));
      return [...recents, ...rest].slice(0, 18);
    }
    return searchTools(query, category).slice(0, 24);
  }, [query, category, recentIds]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setCategory('all');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (results.length === 0 ? 0 : (idx + 1) % results.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          results.length === 0 ? 0 : (idx - 1 + results.length) % results.length
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectTool(results[activeIndex].id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose, onSelectTool]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/75 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Search QUICKBIN tools"
    >
      <div className="w-full max-w-2xl rounded-lg bg-[#131318] border border-[#292932] overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-4 h-13 border-b border-[#292932]">
          <Search className="w-4 h-4 text-[#92929E] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools by name, format, or task (e.g. merge, compress, pptx, qr)..."
            className="flex-1 bg-transparent text-sm text-[#F4F4F5] placeholder-[#6E6E7A] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#92929E] hover:text-[#F4F4F5] cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category segmented filter */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-[#292932] bg-[#0B0B0D]/50 overflow-x-auto">
          {(['all', 'pdf', 'image', 'student'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#191920] text-[#F4F4F5] border border-[#393946]'
                  : 'text-[#92929E] hover:text-[#F4F4F5] border border-transparent'
              }`}
            >
              {cat === 'all' ? 'All tools' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#292932]/50">
          {results.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-[#F4F4F5]">No tools matched "{query}"</p>
              <p className="text-xs text-[#92929E] mt-1">
                Try keywords like pdf, compress, jpg, watermark, docx, zip, or ocr.
              </p>
            </div>
          ) : (
            results.map((tool, idx) => {
              const isRecent = !query.trim() && category === 'all' && recentIds.includes(tool.id);
              const active = idx === activeIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectTool(tool.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-4 px-4 py-3 text-left transition-colors cursor-pointer ${
                    active ? 'bg-[#191920]' : 'bg-transparent hover:bg-[#191920]/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 border ${
                        active
                          ? 'bg-[#9B7BFF]/15 border-[#9B7BFF]/50 text-[#9B7BFF]'
                          : 'bg-[#0B0B0D] border-[#292932] text-[#92929E]'
                      }`}
                    >
                      <ToolIcon name={tool.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#F4F4F5] truncate">
                          {tool.name}
                        </span>
                        {isRecent && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#F4D35E]">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Recent
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#92929E] truncate">{tool.shortDesc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline text-xs text-[#6E6E7A]">
                      {CATEGORY_LABELS[tool.category]}
                    </span>
                    <ArrowRight
                      className={`w-3.5 h-3.5 transition-transform ${
                        active ? 'text-[#9B7BFF] translate-x-0.5' : 'text-[#6E6E7A]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#292932] bg-[#0B0B0D]/70 flex items-center justify-between text-[11px] text-[#6E6E7A]">
          <span>Arrow keys to navigate · Enter to open · Esc to close</span>
          <span className="font-mono tabular-nums">{results.length} shown</span>
        </div>
      </div>
    </div>
  );
}
