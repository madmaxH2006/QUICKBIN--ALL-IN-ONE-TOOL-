import { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import { replaceExtension, sanitizeFilename, stripExtension } from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface SignatureCleanerToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

type InkColor = 'original' | 'black' | 'blue' | 'navy';
type OutputMode = 'transparent-png' | 'white-png' | 'white-jpg';

const INK_RGB: Record<Exclude<InkColor, 'original'>, [number, number, number]> = {
  black: [16, 16, 20],
  blue: [29, 78, 216],
  navy: [23, 37, 84],
};

function detectPaperThreshold(data: Uint8ClampedArray, width: number, height: number): number {
  const samples: number[] = [];
  const stepX = Math.max(1, Math.floor(width / 48));
  const stepY = Math.max(1, Math.floor(height / 48));
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const i = (y * width + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      samples.push(lum);
    }
  }
  samples.sort((a, b) => a - b);
  const bgLum = samples[Math.floor(samples.length * 0.85)] ?? 220;
  // Place threshold cleanly below paper brightness to drop gray shadows while preserving ink
  return Math.max(95, Math.min(235, Math.round(bgLum * 0.82)));
}

function processSignatureCanvas(
  source: HTMLImageElement,
  options: {
    threshold: number;
    softness: number;
    inkColor: InkColor;
    autoTrim: boolean;
    outputMode: OutputMode;
    maxPreviewWidth?: number;
  }
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const scale = options.maxPreviewWidth
    ? Math.min(1, options.maxPreviewWidth / source.naturalWidth)
    : 1;
  const w = Math.max(1, Math.round(source.naturalWidth * scale));
  const h = Math.max(1, Math.round(source.naturalHeight * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  ctx.drawImage(source, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const px = imgData.data;

  const low = Math.max(0, options.threshold - options.softness);
  const high = Math.min(255, options.threshold + options.softness);
  const span = Math.max(1, high - low);
  const targetRgb = options.inkColor === 'original' ? null : INK_RGB[options.inkColor];

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const a = px[i + 3];

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      let inkAlpha = 0;
      if (lum <= low) {
        inkAlpha = 1;
      } else if (lum < high) {
        inkAlpha = 1 - (lum - low) / span;
      }

      const finalAlpha = Math.round(inkAlpha * (a / 255) * 255);
      if (finalAlpha > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }

      if (targetRgb) {
        px[i] = targetRgb[0];
        px[i + 1] = targetRgb[1];
        px[i + 2] = targetRgb[2];
      } else if (finalAlpha > 0) {
        // Slightly deepen original ink so faint pen strokes stay readable
        px[i] = Math.round(r * 0.85);
        px[i + 1] = Math.round(g * 0.85);
        px[i + 2] = Math.round(b * 0.85);
      }
      px[i + 3] = finalAlpha;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const hasInk = maxX >= minX && maxY >= minY;
  const pad = options.autoTrim && hasInk ? Math.max(8, Math.round(Math.min(w, h) * 0.03)) : 0;
  const cropX = options.autoTrim && hasInk ? Math.max(0, minX - pad) : 0;
  const cropY = options.autoTrim && hasInk ? Math.max(0, minY - pad) : 0;
  const cropW =
    options.autoTrim && hasInk ? Math.min(w - cropX, maxX - minX + 1 + pad * 2) : w;
  const cropH =
    options.autoTrim && hasInk ? Math.min(h - cropY, maxY - minY + 1 + pad * 2) : h;

  const out = document.createElement('canvas');
  out.width = Math.max(1, cropW);
  out.height = Math.max(1, cropH);
  const outCtx = out.getContext('2d');
  if (!outCtx) throw new Error('Canvas 2D context is unavailable.');

  if (options.outputMode !== 'transparent-png') {
    outCtx.fillStyle = '#FFFFFF';
    outCtx.fillRect(0, 0, out.width, out.height);
  }
  outCtx.drawImage(work, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  return { canvas: out, width: out.width, height: out.height };
}

export function SignatureCleanerTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: SignatureCleanerToolProps) {
  const activeFile = files[0] ?? null;

  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [threshold, setThreshold] = useState(175);
  const [softness, setSoftness] = useState(22);
  const [inkColor, setInkColor] = useState<InkColor>('black');
  const [autoTrim, setAutoTrim] = useState(true);
  const [outputMode, setOutputMode] = useState<OutputMode>('transparent-png');
  const [previewDims, setPreviewDims] = useState<{ w: number; h: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setOutput(null);
    setError(null);
    setPreviewDims(null);
    if (!activeFile) {
      setSourceImg(null);
      return;
    }

    const url = URL.createObjectURL(activeFile.file);
    const img = new Image();
    img.onload = () => {
      setSourceImg(img);
      try {
        const probe = document.createElement('canvas');
        const s = Math.min(1, 320 / img.naturalWidth);
        probe.width = Math.max(1, Math.round(img.naturalWidth * s));
        probe.height = Math.max(1, Math.round(img.naturalHeight * s));
        const ctx = probe.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, probe.width, probe.height);
          const d = ctx.getImageData(0, 0, probe.width, probe.height);
          setThreshold(detectPaperThreshold(d.data, probe.width, probe.height));
        }
      } catch {
        setThreshold(175);
      }
    };
    img.onerror = () => {
      setError(`Could not read "${activeFile.sanitizedName}". Use a JPG, PNG, or WebP photo.`);
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeFile]);

  const handleAutoDetect = useCallback(() => {
    if (!sourceImg) return;
    const probe = document.createElement('canvas');
    const s = Math.min(1, 320 / sourceImg.naturalWidth);
    probe.width = Math.max(1, Math.round(sourceImg.naturalWidth * s));
    probe.height = Math.max(1, Math.round(sourceImg.naturalHeight * s));
    const ctx = probe.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(sourceImg, 0, 0, probe.width, probe.height);
    const d = ctx.getImageData(0, 0, probe.width, probe.height);
    setThreshold(detectPaperThreshold(d.data, probe.width, probe.height));
  }, [sourceImg]);

  useEffect(() => {
    if (!sourceImg || !previewCanvasRef.current || output) return;
    try {
      const result = processSignatureCanvas(sourceImg, {
        threshold,
        softness,
        inkColor,
        autoTrim,
        outputMode,
        maxPreviewWidth: 900,
      });
      const dest = previewCanvasRef.current;
      dest.width = result.width;
      dest.height = result.height;
      const dCtx = dest.getContext('2d');
      if (dCtx) {
        dCtx.clearRect(0, 0, dest.width, dest.height);
        dCtx.drawImage(result.canvas, 0, 0);
      }
      setPreviewDims({
        w: result.width,
        h: result.height,
      });
    } catch {
      // Ignore transient canvas errors
    }
  }, [sourceImg, threshold, softness, inkColor, autoTrim, outputMode, output]);

  const handleExport = async () => {
    if (!sourceImg || !activeFile) return;
    setProcessing(true);
    setError(null);
    try {
      const result = processSignatureCanvas(sourceImg, {
        threshold,
        softness,
        inkColor,
        autoTrim,
        outputMode,
      });
      const mime = outputMode === 'white-jpg' ? 'image/jpeg' : 'image/png';
      const ext = outputMode === 'white-jpg' ? 'jpg' : 'png';
      const blob = await new Promise<Blob>((resolve, reject) => {
        result.canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode cleaned signature.'))),
          mime,
          0.95
        );
      });
      const base = stripExtension(sanitizeFilename(activeFile.sanitizedName, 'signature'));
      setOutput({
        blob,
        filename: replaceExtension(`${base}_clean`, ext),
        mime,
        size: blob.size,
        originalSize: activeFile.size,
        summary: `${result.width} × ${result.height} px · ${
          outputMode === 'transparent-png' ? 'Transparent PNG' : `White ${ext.toUpperCase()}`
        }`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clean signature.');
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
          onRemoveFile(id);
        }}
        onClearAll={() => {
          setOutput(null);
          onClearAll();
        }}
        label="Drop a photo of your handwritten signature on white paper"
        hint="Removes gray paper shadows and exports a clean PNG ready for Sign PDF or forms"
      />

      {activeFile && sourceImg && !output && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Preview panel */}
          <div className="lg:col-span-7 rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#92929E]">
              <span>Cleaned signature preview</span>
              {previewDims && (
                <span className="font-mono tabular-nums text-[#F4F4F5]">
                  {outputMode === 'transparent-png' ? 'Transparent' : 'White background'}
                </span>
              )}
            </div>

            <div
              className="rounded-md border border-[#292932] min-h-[240px] p-6 flex items-center justify-center overflow-hidden"
              style={
                outputMode === 'transparent-png'
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg, #27272A 25%, transparent 25%), linear-gradient(-45deg, #27272A 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272A 75%), linear-gradient(-45deg, transparent 75%, #27272A 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      backgroundColor: '#18181B',
                    }
                  : { backgroundColor: '#FFFFFF' }
              }
            >
              <canvas
                ref={previewCanvasRef}
                className="max-w-full max-h-[300px] w-auto h-auto object-contain"
              />
            </div>

            <p className="text-[11px] text-[#6E6E7A]">
              Tip: Raise the threshold if faint paper shadows stay visible; lower it if thin pen strokes fade.
            </p>
          </div>

          {/* Controls */}
          <div className="lg:col-span-5 rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#92929E]">Paper cleanup threshold</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-xs text-[#F4F4F5]">
                    {threshold}
                  </span>
                  <button
                    type="button"
                    onClick={handleAutoDetect}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/60 text-[11px] text-[#9B7BFF] cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Auto
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={60}
                max={240}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="w-full accent-[#9B7BFF]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#92929E]">Stroke edge softness</span>
                <span className="font-mono tabular-nums text-[#F4F4F5]">{softness}</span>
              </div>
              <input
                type="range"
                min={4}
                max={55}
                value={softness}
                onChange={(e) => setSoftness(Number(e.target.value))}
                className="w-full accent-[#9B7BFF]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs text-[#92929E]">Ink color</span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'black', label: 'Pure black', swatch: '#101014' },
                    { id: 'blue', label: 'Royal blue', swatch: '#1D4ED8' },
                    { id: 'navy', label: 'Dark navy', swatch: '#172554' },
                    { id: 'original', label: 'Original ink', swatch: '' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setInkColor(item.id)}
                    className={`h-9 px-3 rounded-md text-xs font-medium border flex items-center gap-2 transition-colors cursor-pointer ${
                      inkColor === item.id
                        ? 'bg-[#191920] border-[#9B7BFF] text-[#F4F4F5]'
                        : 'bg-[#191920]/60 border-[#292932] text-[#92929E] hover:border-[#393946] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-[#393946] shrink-0"
                      style={{
                        background: item.swatch
                          ? item.swatch
                          : 'linear-gradient(135deg, #1D4ED8 0%, #101014 100%)',
                      }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#92929E]">Output format</span>
              <select
                value={outputMode}
                onChange={(e) => setOutputMode(e.target.value as OutputMode)}
                className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
              >
                <option value="transparent-png">Transparent PNG (best for PDFs)</option>
                <option value="white-png">White background PNG</option>
                <option value="white-jpg">White background JPG (smaller)</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={autoTrim}
                onChange={(e) => setAutoTrim(e.target.checked)}
                className="accent-[#9B7BFF]"
              />
              Auto-trim blank whitespace around signature
            </label>

            {error && (
              <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/30 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={processing}
              onClick={() => void handleExport()}
              className="w-full h-10 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing ? 'Exporting...' : 'Clean & export signature'}
            </button>
          </div>
        </div>
      )}

      {output && (
        <ResultPanel
          output={output}
          onReset={() => setOutput(null)}
          nextActions={[
            { label: 'Sign PDF with this', toolId: 'sign-pdf' },
            { label: 'Compress image', toolId: 'image-compressor' },
          ]}
          onHandoff={onHandoff}
        />
      )}
    </div>
  );
}
