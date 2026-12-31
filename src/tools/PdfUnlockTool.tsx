import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import { suggestPdfFilename } from '../lib/pdfEngine';
import {
  inspectPdfLockStatus,
  unlockPdfWithPassword,
  type PdfLockStatus,
} from '../lib/pdfRender';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PdfUnlockToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

type QualityPreset = 'crisp' | 'lossless' | 'print';

const QUALITY_PRESETS: Record<
  QualityPreset,
  { label: string; hint: string; scale: number; format: 'image/jpeg' | 'image/png'; quality: number }
> = {
  crisp: {
    label: 'Crisp (2× · Recommended)',
    hint: 'Sharp text, balanced size',
    scale: 2.0,
    format: 'image/jpeg',
    quality: 0.92,
  },
  lossless: {
    label: 'Lossless PNG (2×)',
    hint: 'Zero compression artifacts',
    scale: 2.0,
    format: 'image/png',
    quality: 1.0,
  },
  print: {
    label: 'High-DPI Print (3×)',
    hint: 'Best for printing or archiving',
    scale: 3.0,
    format: 'image/jpeg',
    quality: 0.94,
  },
};

export function PdfUnlockTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: PdfUnlockToolProps) {
  const activeFile = files[0] ?? null;

  const [checking, setChecking] = useState(false);
  const [lockStatus, setLockStatus] = useState<PdfLockStatus | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [preset, setPreset] = useState<QualityPreset>('crisp');

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  useEffect(() => {
    setOutput(null);
    setError(null);
    setPassword('');
    setShowPassword(false);
    setLockStatus(null);

    if (!activeFile) {
      setChecking(false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    inspectPdfLockStatus(activeFile.file)
      .then((res) => {
        if (!cancelled) setLockStatus(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setLockStatus({
            status: 'error',
            message: err instanceof Error ? err.message : 'Unable to inspect this PDF.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const handleUnlock = async () => {
    if (!activeFile || !lockStatus) return;
    if (lockStatus.status === 'password-required' && !password) {
      setError('Enter the PDF password to unlock this file.');
      return;
    }

    setProcessing(true);
    setError(null);
    setProgress(4);
    setProgressLabel('Starting local decryption...');

    const cfg = QUALITY_PRESETS[preset];
    try {
      const result = await unlockPdfWithPassword(activeFile.file, {
        password: lockStatus.status === 'password-required' ? password : '',
        scale: cfg.scale,
        format: cfg.format,
        quality: cfg.quality,
        onProgress: (pct, label) => {
          setProgress(pct);
          setProgressLabel(label);
        },
      });
      // Immediately wipe the password from component memory once unlocked
      setPassword('');
      setShowPassword(false);
      setOutput({
        blob: result.blob,
        filename: suggestPdfFilename(activeFile.sanitizedName, 'unlocked'),
        mime: 'application/pdf',
        size: result.blob.size,
        originalSize: activeFile.size,
        summary: `${result.pageCount} ${result.pageCount === 1 ? 'page' : 'pages'} · opens without a password`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unlock PDF.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileWorkspace
        files={files}
        accept={tool.accept}
        multiple={false}
        onAddFiles={onAddFiles}
        onRemoveFile={(id) => {
          setOutput(null);
          setPassword('');
          onRemoveFile(id);
        }}
        onClearAll={() => {
          setOutput(null);
          setPassword('');
          onClearAll();
        }}
        label="Drop a password-protected PDF"
        hint="Enter its password once and save a copy that opens without one · Permission-only locks are removed without a password"
      />

      {activeFile && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 sm:p-6 space-y-5">
          {checking && (
            <p className="text-sm text-[#92929E] font-mono">
              Checking encryption status locally...
            </p>
          )}

          {!checking && lockStatus?.status === 'error' && (
            <p className="text-sm text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/30 rounded-md px-3.5 py-2.5">
              {lockStatus.message}
            </p>
          )}

          {!checking && lockStatus?.status === 'unlocked' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#B8F36B] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-[#F4F4F5]">
                    This PDF is already unlocked
                  </h3>
                  <p className="text-xs text-[#92929E] mt-1">
                    No open password or permission lock was detected ({lockStatus.pageCount}{' '}
                    {lockStatus.pageCount === 1 ? 'page' : 'pages'}). You can use it directly with any other QUICKBIN tool.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onHandoff('compress-pdf', files)}
                  className="h-9 px-3.5 rounded-md bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/60 text-xs font-medium text-[#F4F4F5] cursor-pointer"
                >
                  Open in Compress PDF
                </button>
                <button
                  type="button"
                  onClick={() => onHandoff('pdf-handout', files)}
                  className="h-9 px-3.5 rounded-md bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/60 text-xs font-medium text-[#F4F4F5] cursor-pointer"
                >
                  Open in PDF Handout Maker
                </button>
              </div>
            </div>
          )}

          {!checking &&
            (lockStatus?.status === 'permission-only' ||
              lockStatus?.status === 'password-required') && (
              <>
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 ${
                      lockStatus.status === 'permission-only'
                        ? 'bg-[#B8F36B]/15 border-[#B8F36B]/45 text-[#B8F36B]'
                        : 'bg-[#F4D35E]/15 border-[#F4D35E]/45 text-[#F4D35E]'
                    }`}
                  >
                    {lockStatus.status === 'permission-only' ? (
                      <Unlock className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#F4F4F5]">
                      {lockStatus.status === 'permission-only'
                        ? 'Permission-only lock detected — no password needed'
                        : 'Password required to unlock this PDF'}
                    </h3>
                    <p className="text-xs text-[#92929E] mt-1 leading-relaxed">
                      {lockStatus.status === 'permission-only'
                        ? `This PDF restricts printing, copying, or editing (${lockStatus.pageCount} ${
                            lockStatus.pageCount === 1 ? 'page' : 'pages'
                          }). Click below to save a clean, unrestricted copy.`
                        : 'Enter the document password once below. It stays strictly in this browser tab and is cleared right after unlocking.'}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleUnlock();
                  }}
                  className="space-y-4"
                >
                  {lockStatus.status === 'password-required' && (
                    <label className="block space-y-1.5 max-w-md">
                      <span className="text-xs text-[#92929E]">PDF password</span>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError(null);
                          }}
                          autoComplete="off"
                          placeholder="Enter PDF password"
                          className="w-full h-10 pl-3.5 pr-10 rounded-md bg-[#0B0B0D] border border-[#393946] text-sm font-mono text-[#F4F4F5] placeholder:text-[#6E6E7A] focus:outline-none focus:border-[#9B7BFF]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#92929E] hover:text-[#F4F4F5] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </label>
                  )}

                  <div className="space-y-1.5">
                    <span className="block text-xs text-[#92929E]">Output sharpness</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(Object.entries(QUALITY_PRESETS) as Array<
                        [QualityPreset, (typeof QUALITY_PRESETS)[QualityPreset]]
                      >).map(([key, cfg]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPreset(key)}
                          className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                            preset === key
                              ? 'bg-[#191920] border-[#9B7BFF] text-[#F4F4F5]'
                              : 'bg-[#191920]/50 border-[#292932] text-[#92929E] hover:border-[#393946] hover:text-[#F4F4F5]'
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#F4F4F5]">{cfg.label}</p>
                          <p className="text-[11px] text-[#92929E] mt-0.5">{cfg.hint}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/30 rounded-md px-3 py-2"
                    >
                      {error}
                    </p>
                  )}

                  <div className="pt-1 flex flex-wrap items-center gap-4">
                    <button
                      type="submit"
                      disabled={
                        processing ||
                        (lockStatus.status === 'password-required' && password.length === 0)
                      }
                      className="inline-flex items-center gap-2 h-10 px-6 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Unlock className="w-4 h-4" aria-hidden="true" />
                      {processing ? 'Unlocking...' : 'Unlock & save PDF'}
                    </button>

                    {processing && (
                      <div className="flex-1 min-w-[180px] space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-[#191920] overflow-hidden">
                          <div
                            className="h-full bg-[#B8F36B] transition-all duration-150"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[#92929E] font-mono tabular-nums">
                          {progress}% · {progressLabel}
                        </p>
                      </div>
                    )}
                  </div>
                </form>

                <p className="flex items-start gap-2 text-xs text-[#6E6E7A] pt-3 border-t border-[#292932] leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-[#B8F36B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Processed 100% in your browser — your PDF and password never leave this device. Rebuilds a clean unencrypted PDF so pages keep exact layout and dimensions (text is flattened to crisp images to remove encryption safely).
                  </span>
                </p>
              </>
            )}
        </div>
      )}

      {output && (
        <ResultPanel
          output={output}
          onReset={() => {
            setOutput(null);
            setPassword('');
          }}
          nextActions={[
            { label: 'Compress PDF', toolId: 'compress-pdf' },
            { label: 'PDF Handout Maker', toolId: 'pdf-handout' },
            { label: 'OCR Text Extractor', toolId: 'ocr-extract' },
          ]}
          onHandoff={onHandoff}
        />
      )}
    </div>
  );
}
