import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ToolCard } from '../components/ToolCard';
import { CATEGORY_LABELS, PDF_SUBGROUP_LABELS, searchTools, TOOLS } from '../data/tools';
import type { PdfSubgroup, ToolCategory } from '../types';

interface DirectoryPageProps {
  category: 'all' | ToolCategory;
  favorites: string[];
  onCategoryChange: (cat: 'all' | ToolCategory) => void;
  onOpenTool: (toolId: string) => void;
  onToggleFavorite: (toolId: string) => void;
}

export function DirectoryPage({
  category,
  favorites,
  onCategoryChange,
  onOpenTool,
  onToggleFavorite,
}: DirectoryPageProps) {
  const [query, setQuery] = useState('');
  const [subgroup, setSubgroup] = useState<'all' | PdfSubgroup>('all');

  const filtered = useMemo(() => {
    const base = searchTools(query, category);
    if (category === 'pdf' && subgroup !== 'all') {
      return base.filter((t) => t.subgroup === subgroup);
    }
    return base;
  }, [query, category, subgroup]);

  const title = category === 'all' ? 'All tools' : CATEGORY_LABELS[category];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#292932]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
            {title}
          </h1>
          <p className="text-sm text-[#92929E] mt-1 font-mono tabular-nums">
            {filtered.length} of {category === 'all' ? TOOLS.length : TOOLS.filter((t) => t.category === category).length} utilities available
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#6E6E7A] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tools..."
            className="w-full h-9 pl-9 pr-3 rounded-md bg-[#131318] border border-[#292932] text-sm text-[#F4F4F5] placeholder-[#6E6E7A] focus:border-[#9B7BFF]"
          />
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-1 p-1 rounded-md bg-[#131318] border border-[#292932] overflow-x-auto">
          {(['all', 'pdf', 'image', 'student'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                onCategoryChange(cat);
                setSubgroup('all');
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#191920] text-[#F4F4F5] border border-[#393946]'
                  : 'text-[#92929E] hover:text-[#F4F4F5] border border-transparent'
              }`}
            >
              {cat === 'all' ? 'All tools' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {category === 'pdf' && (
          <div className="flex items-center gap-1 overflow-x-auto">
            {(['all', 'organize', 'optimize', 'edit', 'convert', 'inspect'] as const).map((sg) => (
              <button
                key={sg}
                type="button"
                onClick={() => setSubgroup(sg)}
                className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  subgroup === sg
                    ? 'text-[#9B7BFF] bg-[#9B7BFF]/10'
                    : 'text-[#92929E] hover:text-[#F4F4F5]'
                }`}
              >
                {sg === 'all' ? 'All PDF' : PDF_SUBGROUP_LABELS[sg]}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-12 text-center">
          <p className="text-sm text-[#F4F4F5]">No tools match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSubgroup('all');
            }}
            className="mt-3 text-xs font-medium text-[#9B7BFF] hover:text-[#AD92FF] cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filtered.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              isFavorite={favorites.includes(tool.id)}
              onOpen={onOpenTool}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
