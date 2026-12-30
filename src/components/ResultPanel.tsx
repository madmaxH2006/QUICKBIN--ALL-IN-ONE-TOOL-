import { ArrowRight, CheckCircle2, Download, RotateCcw } from 'lucide-react';
import { createWorkspaceFile, downloadBlob, formatBytes, formatSavings } from '../lib/fileUtils';
import type { ProcessOutputFile, WorkspaceFile } from '../types';

interface ResultPanelProps {
  output: ProcessOutputFile;
  onReset: () => void;
  nextActions?: Array<{ label: string; toolId: string }>;
  onHandoff?: (toolId: string, files: WorkspaceFile[]) => void;
}

export function ResultPanel({ output, onReset, nextActions, onHandoff }: ResultPanelProps) {
  const handleHandoff = async (toolId: string) => {
    if (!onHandoff) return;
    const f = new File([output.blob], output.filename, { type: output.mime });
    const ws = await createWorkspaceFile(f);
    onHandoff(toolId, [ws]);
  };

  return (
    <div className="rounded-lg bg-[#131318] border border-[#B8F36B]/40 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#B8F36B] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">Ready to download</h3>
            <p className="text-xs text-[#92929E] mt-0.5 break-all">{output.filename}</p>
            <p className="text-xs text-[#B8F36B] font-mono tabular-nums mt-1">
              {formatBytes(output.size)}
              {typeof output.originalSize === 'number' && output.originalSize > 0 && (
                <span className="text-[#92929E]">
                  {' '}
                  · from {formatBytes(output.originalSize)} ({formatSavings(output.originalSize, output.size)})
                </span>
              )}
              {output.summary && <span className="text-[#92929E]"> · {output.summary}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => downloadBlob(output.blob, output.filename)}
            className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md bg-[#191920] border border-[#292932] hover:border-[#393946] text-sm text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {nextActions && nextActions.length > 0 && onHandoff && (
        <div className="pt-4 border-t border-[#292932] flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#6E6E7A] mr-1">Continue with output:</span>
          {nextActions.map((act) => (
            <button
              key={act.toolId}
              type="button"
              onClick={() => void handleHandoff(act.toolId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/60 text-xs text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {act.label}
              <ArrowRight className="w-3 h-3 text-[#9B7BFF]" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
