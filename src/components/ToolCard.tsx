import { Star } from 'lucide-react';
import type { ToolDefinition } from '../types';
import { ToolIcon } from './icons';

interface ToolCardProps {
  tool: ToolDefinition;
  isFavorite?: boolean;
  onOpen: (toolId: string) => void;
  onToggleFavorite?: (toolId: string) => void;
}

export function ToolCard({ tool, isFavorite = false, onOpen, onToggleFavorite }: ToolCardProps) {
  return (
    <div className="group relative flex flex-col justify-between p-4 rounded-lg bg-[#131318] border border-[#292932] hover:border-[#393946] hover:bg-[#191920] transition-colors">
      <button
        type="button"
        onClick={() => onOpen(tool.id)}
        className="text-left w-full flex flex-col gap-3 cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="w-8 h-8 rounded-md bg-[#191920] group-hover:bg-[#0B0B0D] border border-[#292932] flex items-center justify-center text-[#9B7BFF] transition-colors">
            <ToolIcon name={tool.icon} className="w-4 h-4" />
          </div>
          {tool.processingMode === 'local-limited' && (
            <span className="text-[11px] text-[#F4D35E] pr-6">Limited</span>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#F4F4F5] leading-snug">{tool.name}</h3>
          <p className="text-xs text-[#92929E] mt-1 leading-relaxed line-clamp-2">
            {tool.shortDesc}
          </p>
        </div>
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(tool.id);
          }}
          className={`absolute top-4 right-4 p-1 rounded transition-colors cursor-pointer ${
            isFavorite
              ? 'text-[#F4D35E]'
              : 'text-[#6E6E7A] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-[#F4F4F5]'
          }`}
          aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Save ${tool.name} to favorites`}
          aria-pressed={isFavorite}
        >
          <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      )}
    </div>
  );
}
