import { useEffect, useMemo, useRef, useState } from 'react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import { replaceExtension, sanitizeFilename, stripExtension } from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PassportPhotoToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

interface PhotoPreset {
  id: string;
  label: string;
  sizeLabel: string;
  widthPx: number;
  heightPx: number;
}

const PHOTO_PRESETS: PhotoPreset[] = [
  {
    id: 'india-passport',
    label: 'India / Passport',
    sizeLabel: '35 × 45 mm · 413 × 531 px',
    widthPx: 413,
    heightPx: 531,
  },
  {
    id: 'exam-admit',
    label: 'Exam / Admit Card',
    sizeLabel: '35 × 45 mm · 413 × 531 px',
    widthPx: 413,
    heightPx: 531,
  },
  {
    id: 'us-visa',
    label: 'US Visa / OCI',
    sizeLabel: '2 × 2 in · 600 × 600 px',
    widthPx: 600,
    heightPx: 600,
  },
  {
    id: 'stamp',
    label: 'Stamp Size',
    sizeLabel: '20 × 25 mm · 236 × 295 px',
    widthPx: 236,
    heightPx: 295,
  },
  {
    id: 'square-512',
    label: 'Portal Square',
    sizeLabel: '512 × 512 px',
    widthPx: 512,
    heightPx: 512,
  },
];

const SHEET_SPECS = {
  '4x6': { label: '4 × 6 in photo paper', widthPx: 1800, heightPx: 1200 },
  A4: { label: 'A4 sheet (300 DPI)', widthPx: 2480, heightPx: 3508 },
} as const;

type SheetKey = keyof typeof SHEET_SPECS;

function drawCroppedPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  opts: {
    zoom: number;
    panX: number; // -1..1
    panY: number; // -1..1
    bgColor: string;
    border: boolean;
  }
) {
  ctx.fillStyle = opts.bgColor;
  ctx.fillRect(0, 0, targetW, targetH);

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = targetW / targetH;
  const baseScale =
    imgRatio > targetRatio ? targetH / img.naturalHeight : targetW / img.naturalWidth;
  const scale = baseScale * opts.zoom;

  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  const overflowX = Math.max(0, (drawW - targetW) / 2);
  const overflowY = Math.max(0, (drawH - targetH) / 2);

  const x = (targetW - drawW) / 2 - opts.panX * overflowX;
  const y = (targetH - drawH) / 2 - opts.panY * overflowY;
  ctx.drawImage(img, x, y, drawW, drawH);

  if (opts.border) {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = Math.max(2, Math.round(targetW * 0.004));
    ctx.strokeRect(
      ctx.lineWidth / 2,
      ctx.lineWidth / 2,
      targetW - ctx.lineWidth,
      targetH - ctx.lineWidth
    );
  }
}

export function PassportPhotoTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: PassportPhotoToolProps) {
  const activeFile = files[0] ?? null;

  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [presetId, setPresetId] = useState<string>('india-passport');
  const [exportMode, setExportMode] = useState<'single' | 'sheet'>('single');
  const [sheetKey, setSheetKey] = useState<SheetKey>('4x6');
  const [zoom, setZoom] = useState(1.1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(-0.1);
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState(0.88);
  const [border, setBorder] = useState(false);
  const [cutLines, setCutLines] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [gapPx, setGapPx] = useState(28);
  const [copies, setCopies] = useState(8);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const preset = PHOTO_PRESETS.find((p) => p.id === presetId) ?? PHOTO_PRESETS[0];
  const sheetSpec = SHEET_SPECS[sheetKey];

  const sheetLayout = useMemo(() => {
    const pad = 48;
    const cols = Math.max(
      1,
      Math.floor((sheetSpec.widthPx - pad * 2 + gapPx) / (preset.widthPx + gapPx))
    );
    const rows = Math.max(
      1,
      Math.floor((sheetSpec.heightPx - pad * 2 + gapPx) / (preset.heightPx + gapPx))
    );
    return { cols, rows, maxCopies: cols * rows };
  }, [sheetSpec, preset, gapPx]);

  useEffect(() => {
    setCopies((prev) => Math.min(prev, sheetLayout.maxCopies));
  }, [sheetLayout.maxCopies]);

  useEffect(() => {
    setOutput(null);
    setError(null);
    if (!activeFile) {
      setSourceImg(null);
      return;
    }
    const url = URL.createObjectURL(activeFile.file);
    const img = new Image();
    img.onload = () => setSourceImg(img);
    img.onerror = () =>
      setError(`Could not read "${activeFile.sanitizedName}". Use a JPG, PNG, or WebP photo.`);
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeFile]);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!sourceImg || !previewCanvasRef.current || output) return;
    const canvas = previewCanvasRef.current;
    const previewScale = Math.min(1, 360 / preset.widthPx);
    canvas.width = Math.round(preset.widthPx * previewScale);
    canvas.height = Math.round(preset.heightPx * previewScale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCroppedPortrait(ctx, sourceImg, canvas.width, canvas.height, {
      zoom,
      panX,
      panY,
      bgColor,
      border,
    });
  }, [sourceImg, preset, zoom, panX, panY, bgColor, border, output]);

  const handleExport = async () => {
    if (!sourceImg || !activeFile) return;
    setProcessing(true);
    setError(null);
    try {
      const single = document.createElement('canvas');
      single.width = preset.widthPx;
      single.height = preset.heightPx;
      const sCtx = single.getContext('2d');
      if (!sCtx) throw new Error('Canvas 2D context is unavailable.');
      drawCroppedPortrait(sCtx, sourceImg, single.width, single.height, {
        zoom,
        panX,
        panY,
        bgColor,
        border,
      });

      let targetCanvas = single;
      let summary = `${preset.widthPx} × ${preset.heightPx} px · ${preset.label}`;
      let suffix = preset.id;

      if (exportMode === 'sheet') {
        const sheet = document.createElement('canvas');
        sheet.width = sheetSpec.widthPx;
        sheet.height = sheetSpec.heightPx;
        const ctx = sheet.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context is unavailable.');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, sheet.width, sheet.height);

        const actualCopies = Math.max(1, Math.min(copies, sheetLayout.maxCopies));
        const usedCols = Math.min(sheetLayout.cols, actualCopies);
        const usedRows = Math.ceil(actualCopies / sheetLayout.cols);
        const gridW = usedCols * preset.widthPx + (usedCols - 1) * gapPx;
        const gridH = usedRows * preset.heightPx + (usedRows - 1) * gapPx;
        const startX = Math.round((sheet.width - gridW) / 2);
        const startY = Math.round((sheet.height - gridH) / 2);

        for (let i = 0; i < actualCopies; i++) {
          const r = Math.floor(i / sheetLayout.cols);
          const c = i % sheetLayout.cols;
          const x = startX + c * (preset.widthPx + gapPx);
          const y = startY + r * (preset.heightPx + gapPx);
          ctx.drawImage(single, x, y);
          if (cutLines) {
            ctx.save();
            ctx.strokeStyle = 'rgba(110,110,122,0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([10, 8]);
            ctx.strokeRect(x, y, preset.widthPx, preset.heightPx);
            ctx.restore();
          }
        }
        targetCanvas = sheet;
        summary = `${actualCopies} copies on ${sheetKey === '4x6' ? '4×6 in' : 'A4'} sheet (300 DPI)`;
        suffix = `${preset.id}_${sheetKey}_sheet`;
      }

      const ext = format === 'image/jpeg' ? 'jpg' : 'png';
      const blob = await new Promise<Blob>((resolve, reject) => {
        targetCanvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode passport photo.'))),
          format,
          format === 'image/jpeg' ? quality : undefined
        );
      });

      const base = stripExtension(sanitizeFilename(activeFile.sanitizedName, 'photo'));
      setOutput({
        blob,
        filename: replaceExtension(`${base}_${suffix}`, ext),
        mime: format,
        size: blob.size,
        originalSize: activeFile.size,
        summary,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export photo.');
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
        label="Drop a front-facing portrait photo"
        hint="Crop to exact 300 DPI passport/exam sizes or tile onto a printable 4×6 / A4 sheet"
      />

      {activeFile && sourceImg && !output && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive crop preview */}
          <div className="lg:col-span-5 rounded-lg bg-[#131318] border border-[#292932] p-5 flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between text-xs text-[#92929E]">
              <span>Drag photo to align</span>
              <span className="font-mono tabular-nums text-[#F4F4F5]">
                {preset.widthPx} × {preset.heightPx} px
              </span>
            </div>

            <div
              className="relative rounded-md overflow-hidden border border-[#393946] select-none touch-none cursor-grab active:cursor-grabbing max-w-[260px] w-full"
              style={{ aspectRatio: `${preset.widthPx} / ${preset.heightPx}` }}
              onPointerDown={(e) => {
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                dragRef.current = { x: e.clientX, y: e.clientY, panX, panY };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = (e.clientX - dragRef.current.x) / 140;
                const dy = (e.clientY - dragRef.current.y) / 140;
                setPanX(Math.max(-1, Math.min(1, dragRef.current.panX - dx)));
                setPanY(Math.max(-1, Math.min(1, dragRef.current.panY - dy)));
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
            >
              <canvas ref={previewCanvasRef} className="w-full h-full block" />
              {showGuides && (
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                  {/* Eye line & head oval guides */}
                  <div className="absolute left-0 right-0 top-[42%] border-t border-dashed border-[#B8F36B]/80" />
                  <div className="absolute top-0 bottom-0 left-1/2 border-l border-dashed border-[#F4F4F5]/40" />
                  <div
                    className="absolute left-[18%] right-[18%] top-[12%] bottom-[26%] rounded-[50%] border border-dashed border-[#9B7BFF]/80"
                  />
                </div>
              )}
            </div>

            <div className="w-full flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-[#92929E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGuides}
                  onChange={(e) => setShowGuides(e.target.checked)}
                  className="accent-[#9B7BFF]"
                />
                Show head &amp; eye guide
              </label>
              <button
                type="button"
                onClick={() => {
                  setZoom(1.1);
                  setPanX(0);
                  setPanY(-0.1);
                }}
                className="text-[#9B7BFF] hover:text-[#AD92FF] cursor-pointer"
              >
                Center
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="lg:col-span-7 rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">Photo size preset</span>
                <select
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                  className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                >
                  {PHOTO_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.sizeLabel})
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <span className="block text-xs text-[#92929E] mb-1.5">Export mode</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExportMode('single')}
                    className={`h-9 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                      exportMode === 'single'
                        ? 'bg-[#9B7BFF] text-[#0B0B0D] border-[#9B7BFF]'
                        : 'bg-[#191920] text-[#F4F4F5] border-[#292932] hover:border-[#393946]'
                    }`}
                  >
                    Single photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportMode('sheet')}
                    className={`h-9 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                      exportMode === 'sheet'
                        ? 'bg-[#9B7BFF] text-[#0B0B0D] border-[#9B7BFF]'
                        : 'bg-[#191920] text-[#F4F4F5] border-[#292932] hover:border-[#393946]'
                    }`}
                  >
                    Printable sheet
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#92929E]">Zoom</span>
                  <span className="font-mono tabular-nums text-[#F4F4F5]">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.6}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#9B7BFF]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#92929E]">Horizontal</span>
                  <span className="font-mono tabular-nums text-[#F4F4F5]">
                    {Math.round(panX * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={panX}
                  onChange={(e) => setPanX(Number(e.target.value))}
                  className="w-full accent-[#9B7BFF]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#92929E]">Vertical</span>
                  <span className="font-mono tabular-nums text-[#F4F4F5]">
                    {Math.round(panY * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={panY}
                  onChange={(e) => setPanY(Number(e.target.value))}
                  className="w-full accent-[#9B7BFF]"
                />
              </label>
            </div>

            {exportMode === 'sheet' && (
              <div className="rounded-md bg-[#191920]/70 border border-[#292932] p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs text-[#92929E]">Paper size</span>
                    <select
                      value={sheetKey}
                      onChange={(e) => setSheetKey(e.target.value as SheetKey)}
                      className="w-full h-9 px-2.5 rounded-md bg-[#131318] border border-[#292932] text-xs text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                    >
                      {Object.entries(SHEET_SPECS).map(([k, spec]) => (
                        <option key={k} value={k}>
                          {spec.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#92929E]">Copies</span>
                      <span className="font-mono tabular-nums text-[#B8F36B]">
                        {copies} / {sheetLayout.maxCopies}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={sheetLayout.maxCopies}
                      value={copies}
                      onChange={(e) => setCopies(Number(e.target.value))}
                      className="w-full accent-[#B8F36B]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#92929E]">Cut spacing</span>
                      <span className="font-mono tabular-nums text-[#F4F4F5]">{gapPx} px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={64}
                      step={4}
                      value={gapPx}
                      onChange={(e) => setGapPx(Number(e.target.value))}
                      className="w-full accent-[#9B7BFF]"
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cutLines}
                    onChange={(e) => setCutLines(e.target.checked)}
                    className="accent-[#9B7BFF]"
                  />
                  Draw dashed scissor cut lines
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">File format</span>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as 'image/jpeg' | 'image/png')}
                  className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-xs text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                >
                  <option value="image/jpeg">JPG (best for exam portals)</option>
                  <option value="image/png">PNG (lossless)</option>
                </select>
              </label>

              {format === 'image/jpeg' ? (
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#92929E]">JPG quality</span>
                    <span className="font-mono tabular-nums text-[#F4F4F5]">
                      {Math.round(quality * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.35}
                    max={0.98}
                    step={0.01}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-[#9B7BFF]"
                  />
                </label>
              ) : (
                <div />
              )}

              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">Fill color (transparent PNGs)</span>
                <div className="flex items-center gap-2">
                  {['#FFFFFF', '#DBEAFE', '#E5E7EB'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      aria-label={`Background fill ${hex}`}
                      className={`w-7 h-7 rounded border cursor-pointer ${
                        bgColor === hex ? 'border-[#9B7BFF] ring-1 ring-[#9B7BFF]' : 'border-[#393946]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label="Custom background fill color"
                    className="w-7 h-7 rounded bg-transparent border border-[#393946] cursor-pointer"
                  />
                </div>
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={border}
                onChange={(e) => setBorder(e.target.checked)}
                className="accent-[#9B7BFF]"
              />
              Add subtle thin border around photo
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
              {processing
                ? 'Rendering...'
                : exportMode === 'sheet'
                ? `Export ${copies}-photo print sheet`
                : 'Export passport photo'}
            </button>
          </div>
        </div>
      )}

      {output && (
        <ResultPanel
          output={output}
          onReset={() => setOutput(null)}
          nextActions={[
            { label: 'Compress to exact KB', toolId: 'image-compressor' },
            { label: 'Strip EXIF tags', toolId: 'exif-remover' },
          ]}
          onHandoff={onHandoff}
        />
      )}
    </div>
  );
}
