import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ClipboardPaste, Plus, X } from 'lucide-react';
import { getRecommendedToolsForFiles } from '../data/tools';
import { createWorkspaceFile, formatBytes, revokeWorkspaceFiles } from '../lib/fileUtils';
import type { ToolDefinition, WorkspaceFile } from '../types';
import { ToolIcon } from './icons';
import { DropzoneOfflineTab } from './PWAInstallButton';

interface UniversalDropzoneProps {
  onLaunchToolWithFiles: (toolId: string, files: WorkspaceFile[]) => void;
}

const SUPPORTED_FORMATS = [
  'PDF',
  'Image',
  'JPG / PNG',
  'WebP',
  'HEIC',
  'DOCX',
  'PPTX',
  'ZIP',
  'Text',
  'CSV',
];

export function UniversalDropzone({ onLaunchToolWithFiles }: UniversalDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [isMac, setIsMac] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<WorkspaceFile[]>([]);
  const noticeTimerRef = useRef<number | null>(null);
  filesRef.current = files;

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent));
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      // Only revoke previews if user leaves without handing them off
      // Hand-off clears files state without revoking.
      if (filesRef.current.length > 0) {
        revokeWorkspaceFiles(filesRef.current);
      }
    };
  }, []);

  const showPasteNotice = useCallback((msg: string) => {
    setPasteNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setPasteNotice(null);
    }, 3000);
  }, []);

  const ingestFiles = useCallback(async (incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter((f) => f.size >= 0);
    if (arr.length === 0) return;
    setDetecting(true);
    try {
      const created = await Promise.all(arr.map((f) => createWorkspaceFile(f)));
      setFiles((prev) => [...prev, ...created]);
    } finally {
      setDetecting(false);
    }
  }, []);

  // Clipboard paste support on homepage
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      const items = e.clipboardData?.files;
      if (items && items.length > 0) {
        e.preventDefault();
        void ingestFiles(items);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [ingestFiles]);

  const handlePasteButton = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      showPasteNotice(`Press ${isMac ? '⌘V' : 'Ctrl+V'} to paste a screenshot or copied file.`);
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      const extracted: File[] = [];
      let index = 0;
      for (const item of items) {
        for (const type of item.types) {
          if (type.startsWith('image/') || type === 'application/pdf') {
            const blob = await item.getType(type);
            const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'bin';
            extracted.push(
              new File([blob], `pasted_${Date.now()}_${++index}.${ext}`, { type })
            );
          }
        }
      }
      if (extracted.length > 0) {
        await ingestFiles(extracted);
      } else {
        showPasteNotice('No image or PDF found on clipboard.');
      }
    } catch {
      showPasteNotice(`Press ${isMac ? '⌘V' : 'Ctrl+V'} to paste directly from clipboard.`);
    }
  };

  const handleRemove = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) revokeWorkspaceFiles([target]);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleClear = () => {
    revokeWorkspaceFiles(files);
    setFiles([]);
  };

  const handleLaunch = (tool: ToolDefinition) => {
    const handoff = files;
    filesRef.current = [];
    setFiles([]);
    onLaunchToolWithFiles(tool.id, handoff);
  };

  const recommended = getRecommendedToolsForFiles(files.map((f) => f.detectedKind));
  const totalBytes = files.reduce((acc, f) => acc + f.size, 0);

  return (
    <div className="space-y-4">
      <div className="relative pt-1">
        <DropzoneOfflineTab />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            if (e.currentTarget === e.target) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) {
              void ingestFiles(e.dataTransfer.files);
            }
          }}
          aria-label="Drop your files here or choose files"
          className={`group relative z-10 w-full rounded-2xl border p-6 sm:p-8 lg:p-9 transition-colors ${
            dragging
              ? 'border-[#9B7BFF] bg-[#191920]'
              : 'border-[#292932] bg-[#131318] hover:border-[#393946]'
          }`}
        >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void ingestFiles(e.target.files);
            }
            e.target.value = '';
          }}
        />

        {/* Top row: tilted + icon tile and Universal drop label */}
        <div className="flex items-start justify-between gap-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Add files"
            className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-2xl bg-[#0B0B0D] border flex items-center justify-center text-[#F4F4F5] shadow-md transition-all duration-200 cursor-pointer shrink-0 ${
              dragging
                ? 'border-[#9B7BFF] rotate-0 scale-105'
                : 'border-[#292932] -rotate-6 group-hover:rotate-0 group-hover:border-[#9B7BFF]/60'
            }`}
          >
            <Plus className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.25]" aria-hidden="true" />
          </button>

          <span className="px-3 py-1.5 rounded-md bg-[#191920] border border-[#292932] text-xs font-medium text-[#92929E] whitespace-nowrap shrink-0">
            Universal drop
          </span>
        </div>

        {/* Heading & subtitle */}
        <div className="mt-5 sm:mt-6">
          <h2 className="text-[clamp(1.85rem,3.6vw,2.65rem)] font-bold tracking-[-0.03em] leading-[1.08] text-[#F4F4F5]">
            {detecting ? 'Inspecting files...' : 'Drop anything'}
          </h2>
          <p className="mt-2 text-sm sm:text-base font-medium text-[#92929E] flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>We&apos;ll figure out what it is.</span>
            <span className="text-[#393946]" aria-hidden="true">·</span>
            <span className="text-[#B8F36B] text-xs sm:text-sm font-medium">
              Can upload unlimited files
            </span>
          </p>
        </div>

        {/* Format chips row */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {SUPPORTED_FORMATS.map((fmt) => (
            <span
              key={fmt}
              className="px-2.5 py-1 rounded-md bg-[#191920] border border-[#292932] text-xs font-medium text-[#F4F4F5]/90"
            >
              {fmt}
            </span>
          ))}
        </div>

        {/* Action row */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="h-11 px-6 rounded-xl bg-[#9B7BFF] hover:bg-[#AD92FF] text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Choose file
            </button>

            <button
              type="button"
              onClick={() => void handlePasteButton()}
              className="inline-flex items-center gap-2.5 h-11 px-4 rounded-xl bg-[#191920] border border-[#292932] hover:border-[#393946] text-sm font-semibold text-[#F4F4F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardPaste className="w-4 h-4 text-[#92929E]" aria-hidden="true" />
              <span>Paste</span>
              <span className="inline-flex items-center gap-1 ml-0.5" aria-hidden="true">
                <kbd className="px-1.5 py-0.5 rounded bg-[#0B0B0D] border border-[#292932] text-[11px] font-mono font-normal text-[#92929E]">
                  {isMac ? '⌘' : 'Ctrl'}
                </kbd>
                <kbd className="px-1.5 py-0.5 rounded bg-[#0B0B0D] border border-[#292932] text-[11px] font-mono font-normal text-[#92929E]">
                  V
                </kbd>
              </span>
            </button>
          </div>

          <div className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-medium text-[#92929E] whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#B8F36B] shrink-0" aria-hidden="true" />
            <span>Nothing leaves this device</span>
          </div>
        </div>

          {pasteNotice && (
            <p className="mt-3 text-xs text-[#F4D35E]" role="status" aria-live="polite">
              {pasteNotice}
            </p>
          )}
        </div>
      </div>

      {/* Detected file tray + recommended tool picker */}
      {files.length > 0 && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h3 className="text-sm font-semibold text-[#F4F4F5]">
                {files.length} {files.length === 1 ? 'file' : 'files'} detected
              </h3>
              <p className="text-xs text-[#92929E] mt-0.5 font-mono tabular-nums">
                {formatBytes(totalBytes)} total · choose an action to open with your files loaded
              </p>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-[#92929E] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Clear files
            </button>
          </div>

          <div className="divide-y divide-[#292932] border-y border-[#292932]">
            {files.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.sanitizedName}
                      className="w-8 h-8 rounded object-cover border border-[#292932] shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded bg-[#191920] border border-[#292932] flex items-center justify-center text-[10px] font-mono uppercase text-[#92929E] shrink-0">
                      {item.extension.slice(0, 4) || 'BIN'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-[#F4F4F5] truncate">{item.sanitizedName}</p>
                    <p className="text-xs text-[#6E6E7A] font-mono tabular-nums">
                      {formatBytes(item.size)} · {item.signatureLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  className="p-1.5 text-[#6E6E7A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                  aria-label={`Remove ${item.sanitizedName}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div>
            <p className="text-xs font-medium text-[#92929E] mb-3">Recommended tools</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {recommended.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleLaunch(tool)}
                  className="flex items-center justify-between gap-3 p-3 rounded-md bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/70 text-left transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ToolIcon name={tool.icon} className="w-4 h-4 text-[#9B7BFF] shrink-0" />
                    <span className="text-xs font-medium text-[#F4F4F5] truncate">{tool.name}</span>
                  </div>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#6E6E7A] group-hover:text-[#F4F4F5] group-hover:translate-x-0.5 transition-all shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
