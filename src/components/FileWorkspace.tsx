import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { createWorkspaceFile, formatBytes, getLargeFileWarning } from '../lib/fileUtils';
import type { WorkspaceFile } from '../types';

interface FileWorkspaceProps {
  files: WorkspaceFile[];
  accept: string;
  multiple: boolean;
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  label?: string;
  hint?: string;
}

export function FileWorkspace({
  files,
  accept,
  multiple,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onReorder,
  label = 'Drop files here or click to browse',
  hint,
}: FileWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const handleFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const selected = multiple ? Array.from(list) : [list[0]];
    const created = await Promise.all(selected.map((f) => createWorkspaceFile(f)));
    onAddFiles(created);
  };

  const largeWarning = getLargeFileWarning(files);
  const totalSize = files.reduce((acc, f) => acc + f.size, 0);

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept={accept || undefined}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {files.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`rounded-lg border border-dashed px-6 py-12 text-center transition-colors cursor-pointer ${
            dragOver
              ? 'border-[#9B7BFF] bg-[#191920]'
              : 'border-[#393946] bg-[#131318] hover:border-[#9B7BFF]/70'
          }`}
        >
          <div className="w-10 h-10 mx-auto mb-3 rounded-md bg-[#191920] border border-[#292932] flex items-center justify-center text-[#9B7BFF]">
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#F4F4F5]">{label}</p>
          <p className="text-xs text-[#92929E] mt-1">
            {hint || (multiple ? 'Select one or more files · Drag & drop supported' : 'Select a file · Drag & drop supported')}
          </p>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setDragOver(true);
            }
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            if (e.dataTransfer.files?.length) {
              e.preventDefault();
              setDragOver(false);
              void handleFiles(e.dataTransfer.files);
            }
          }}
          className={`rounded-lg bg-[#131318] border transition-colors overflow-hidden ${
            dragOver ? 'border-[#9B7BFF]' : 'border-[#292932]'
          }`}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#292932] bg-[#0B0B0D]/40">
            <span className="text-xs text-[#92929E] font-mono tabular-nums">
              {files.length} {files.length === 1 ? 'file' : 'files'} · {formatBytes(totalSize)}
            </span>
            <div className="flex items-center gap-3">
              {multiple && (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9B7BFF] hover:text-[#AD92FF] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add more
                </button>
              )}
              {!multiple && (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="text-xs font-medium text-[#9B7BFF] hover:text-[#AD92FF] cursor-pointer whitespace-nowrap"
                >
                  Replace file
                </button>
              )}
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs text-[#92929E] hover:text-[#F4F4F5] cursor-pointer whitespace-nowrap"
              >
                Clear all
              </button>
            </div>
          </div>

          <ul className="divide-y divide-[#292932]">
            {files.map((item, idx) => (
              <li
                key={item.id}
                draggable={Boolean(onReorder && files.length > 1)}
                onDragStart={() => setDragIndex(idx)}
                onDragEnd={() => {
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                onDragOver={(e) => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    e.preventDefault();
                    setOverIndex(idx);
                  }
                }}
                onDrop={(e) => {
                  if (dragIndex !== null && dragIndex !== idx && onReorder) {
                    e.preventDefault();
                    onReorder(dragIndex, idx);
                  }
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                  overIndex === idx ? 'bg-[#191920]' : ''
                } ${dragIndex === idx ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {onReorder && files.length > 1 && (
                    <GripVertical
                      className="w-4 h-4 text-[#6E6E7A] shrink-0 cursor-grab active:cursor-grabbing"
                      aria-hidden="true"
                    />
                  )}
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.sanitizedName}
                      className="w-9 h-9 rounded object-cover border border-[#292932] shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded bg-[#191920] border border-[#292932] flex items-center justify-center text-[10px] font-mono uppercase text-[#92929E] shrink-0">
                      {item.extension.slice(0, 4) || 'FILE'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-[#F4F4F5] truncate">{item.sanitizedName}</p>
                    <p className="text-xs text-[#6E6E7A] font-mono tabular-nums truncate">
                      {formatBytes(item.size)} · {item.extension.toUpperCase() || 'BIN'} · {item.signatureLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onReorder && files.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorder(idx, idx - 1)}
                        className="p-1.5 rounded text-[#92929E] hover:text-[#F4F4F5] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`Move ${item.sanitizedName} up`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === files.length - 1}
                        onClick={() => onReorder(idx, idx + 1)}
                        className="p-1.5 rounded text-[#92929E] hover:text-[#F4F4F5] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`Move ${item.sanitizedName} down`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveFile(item.id)}
                    className="p-1.5 rounded text-[#92929E] hover:text-[#F87171] cursor-pointer"
                    aria-label={`Remove ${item.sanitizedName}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {largeWarning && (
        <div className="flex items-start gap-2.5 p-3 rounded-md bg-[#F4D35E]/10 border border-[#F4D35E]/30 text-xs text-[#F4D35E]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">{largeWarning}</p>
        </div>
      )}
    </div>
  );
}
