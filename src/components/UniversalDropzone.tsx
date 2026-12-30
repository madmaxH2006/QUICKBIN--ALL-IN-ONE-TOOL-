import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Upload, X } from 'lucide-react';
import { getRecommendedToolsForFiles } from '../data/tools';
import { createWorkspaceFile, formatBytes, revokeWorkspaceFiles } from '../lib/fileUtils';
import type { ToolDefinition, WorkspaceFile } from '../types';
import { ToolIcon } from './icons';

interface UniversalDropzoneProps {
  onLaunchToolWithFiles: (toolId: string, files: WorkspaceFile[]) => void;
}

export function UniversalDropzone({ onLaunchToolWithFiles }: UniversalDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [detecting, setDetecting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<WorkspaceFile[]>([]);
  filesRef.current = files;

  useEffect(() => {
    return () => {
      // Only revoke previews if user leaves without handing them off
      // Hand-off clears files state without revoking.
      if (filesRef.current.length > 0) {
        revokeWorkspaceFiles(filesRef.current);
      }
    };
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
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        aria-label="Drop your files here or browse files"
        className={`group w-full rounded-lg border border-dashed px-6 py-11 sm:py-14 text-center transition-colors cursor-pointer ${
          dragging
            ? 'border-[#9B7BFF] bg-[#191920]'
            : 'border-[#393946] bg-[#131318] hover:border-[#9B7BFF]/70 hover:bg-[#16161C]'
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
        <div className="w-11 h-11 mx-auto mb-4 rounded-md bg-[#191920] border border-[#292932] flex items-center justify-center text-[#9B7BFF] group-hover:border-[#9B7BFF]/50 transition-colors">
          <Upload className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-base sm:text-lg font-semibold text-[#F4F4F5]">
          {detecting ? 'Inspecting file signatures...' : 'Drop your files here'}
        </p>
        <p className="text-sm text-[#92929E] mt-1">
          or <span className="text-[#9B7BFF] underline underline-offset-4">browse files</span> · paste screenshots with Ctrl+V / Cmd+V
        </p>
        <p className="text-xs text-[#6E6E7A] mt-4">
          PDF, JPG, PNG, WebP, HEIC, DOCX, PPTX, ZIP · Files stay on your device
        </p>
        <p className="text-xs font-medium text-[#B8F36B] mt-1.5">
          Can upload unlimited files
        </p>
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
