import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CropEditor, type CropRectPx } from '../components/CropEditor';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import {
  batchTransformImagesToZip,
  getImageDimensions,
  inspectImageMetadata,
  transformImage,
  type ImageMetadataSummary,
} from '../lib/imageEngine';
import { computeSha256Hex, formatBytes, humanizeError } from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface ImageToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

export function ImageTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: ImageToolProps) {
  const [format, setFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>(
    (tool.defaultParams?.format as 'image/jpeg' | 'image/png' | 'image/webp') || 'image/jpeg'
  );
  const [quality, setQuality] = useState(0.8);
  const [maxWidth, setMaxWidth] = useState<number>(1920);
  const [targetW, setTargetW] = useState(800);
  const [targetH, setTargetH] = useState(600);
  const [lockRatio, setLockRatio] = useState(true);
  const [natDims, setNatDims] = useState({ width: 0, height: 0 });
  const [rotateDeg, setRotateDeg] = useState(90);
  const [flipX, setFlipX] = useState(true);
  const [flipY, setFlipY] = useState(false);
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [prefix, setPrefix] = useState('quickbin');
  const [cropRect, setCropRect] = useState<CropRectPx | undefined>(undefined);
  const [wmText, setWmText] = useState('QUICKBIN');
  const [wmSize, setWmSize] = useState(32);
  const [wmOpacity, setWmOpacity] = useState(0.5);
  const [wmColor, setWmColor] = useState('#FFFFFF');
  const [wmPos, setWmPos] = useState<'bottom-right' | 'center' | 'tiled'>('bottom-right');

  const [meta, setMeta] = useState<ImageMetadataSummary | null>(null);
  const [sha256, setSha256] = useState('');
  const [dimRows, setDimRows] = useState<
    Array<{ name: string; size: number; width: number; height: number; aspectRatio: string; megapixels: string }>
  >([]);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);
  const [outPreviewUrl, setOutPreviewUrl] = useState<string | null>(null);

  const primary = files[0] ?? null;

  useEffect(() => {
    return () => {
      if (outPreviewUrl) URL.revokeObjectURL(outPreviewUrl);
    };
  }, [outPreviewUrl]);

  useEffect(() => {
    setOutput(null);
    setError(null);
    setMeta(null);
    setSha256('');
    setDimRows([]);
    if (!primary) return;

    if (tool.workspace === 'img-resize') {
      void getImageDimensions(primary.file)
        .then((d) => {
          setNatDims({ width: d.width, height: d.height });
          setTargetW(d.width);
          setTargetH(d.height);
        })
        .catch(() => {});
    } else if (tool.workspace === 'img-metadata') {
      void (async () => {
        try {
          const [m, h] = await Promise.all([
            inspectImageMetadata(primary.file),
            computeSha256Hex(primary.file),
          ]);
          setMeta(m);
          setSha256(h);
        } catch (err) {
          setError(humanizeError(err));
        }
      })();
    } else if (tool.workspace === 'img-dimensions') {
      void (async () => {
        const rows = [];
        for (const f of files) {
          try {
            const d = await getImageDimensions(f.file);
            rows.push({ name: f.sanitizedName, size: f.size, ...d });
          } catch {
            rows.push({
              name: f.sanitizedName,
              size: f.size,
              width: 0,
              height: 0,
              aspectRatio: '—',
              megapixels: '—',
            });
          }
        }
        setDimRows(rows);
      })();
    }
  }, [files, primary, tool.workspace]);

  const handleWidthChange = (nextW: number) => {
    setTargetW(nextW);
    if (lockRatio && natDims.width > 0 && natDims.height > 0) {
      setTargetH(Math.max(1, Math.round((nextW / natDims.width) * natDims.height)));
    }
  };

  const handleHeightChange = (nextH: number) => {
    setTargetH(nextH);
    if (lockRatio && natDims.width > 0 && natDims.height > 0) {
      setTargetW(Math.max(1, Math.round((nextH / natDims.height) * natDims.width)));
    }
  };

  const handleRun = async () => {
    if (files.length === 0) return;
    setError(null);
    setOutput(null);
    if (outPreviewUrl) {
      URL.revokeObjectURL(outPreviewUrl);
      setOutPreviewUrl(null);
    }
    setProcessing(true);
    setProgress(10);

    try {
      const opts = {
        format: tool.workspace === 'img-compress' && format === 'image/png' ? 'image/webp' : format,
        quality,
        maxWidth: tool.workspace === 'img-compress' || tool.workspace === 'img-batch' ? maxWidth : undefined,
        targetWidth: tool.workspace === 'img-resize' ? Math.max(1, targetW) : undefined,
        targetHeight: tool.workspace === 'img-resize' ? Math.max(1, targetH) : undefined,
        rotateDeg: tool.workspace === 'img-rotate' ? rotateDeg : 0,
        flipX: tool.workspace === 'img-flip' ? flipX : false,
        flipY: tool.workspace === 'img-flip' ? flipY : false,
        backgroundColor: format === 'image/jpeg' ? bgColor : undefined,
        crop: tool.workspace === 'img-crop' ? cropRect : undefined,
        watermark:
          tool.workspace === 'img-watermark'
            ? { text: wmText, fontSize: wmSize, opacity: wmOpacity, colorHex: wmColor, position: wmPos }
            : undefined,
      };

      if (files.length === 1 && tool.workspace !== 'img-batch') {
        const res = await transformImage(files[0].file, opts);
        setOutPreviewUrl(URL.createObjectURL(res.blob));
        setOutput({
          blob: res.blob,
          filename: res.filename,
          mime: opts.format,
          size: res.blob.size,
          originalSize: files[0].size,
          summary: `${res.width} × ${res.height} px`,
        });
      } else {
        const res = await batchTransformImagesToZip(
          files.map((f) => f.file),
          opts,
          tool.workspace === 'img-batch' ? prefix : '',
          (p, l) => {
            setProgress(p);
            setStatus(l);
          }
        );
        setOutput({
          blob: res.zipBlob,
          filename: 'quickbin_images.zip',
          mime: 'application/zip',
          size: res.zipBlob.size,
          originalSize: res.totalOriginal,
          summary: `${files.length} images processed (${formatBytes(res.totalProcessed)} raw)`,
        });
      }
    } catch (err) {
      setError(humanizeError(err));
    } finally {
      setProcessing(false);
    }
  };

  const isInspectOnly = tool.workspace === 'img-metadata' || tool.workspace === 'img-dimensions';

  return (
    <div className="space-y-6">
      <FileWorkspace
        files={files}
        accept={tool.accept}
        multiple={tool.multiple}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
      />

      {error && (
        <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3.5 py-2.5">
          {error}
        </p>
      )}

      {/* EXIF / Metadata Inspector */}
      {tool.workspace === 'img-metadata' && meta && primary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Dimensions', value: `${meta.width} × ${meta.height}` },
              { label: 'Aspect ratio', value: meta.aspectRatio },
              { label: 'Megapixels', value: `${meta.megapixels} MP` },
              { label: 'EXIF segment', value: meta.hasExifSegment ? 'Present' : 'None' },
            ].map((stat) => (
              <div key={stat.label} className="p-4 rounded-lg bg-[#131318] border border-[#292932]">
                <p className="text-xs text-[#92929E]">{stat.label}</p>
                <p className="text-base font-semibold font-mono tabular-nums text-[#F4F4F5] mt-1">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-hidden">
            <dl className="divide-y divide-[#292932] text-xs">
              {[
                ['File size', formatBytes(primary.size)],
                ['MIME / signature', `${primary.mime} (${primary.signatureLabel})`],
                ['Color encoding', meta.colorDepthHint],
                ['GPS tag hint', meta.hasGpsHint ? 'Possible GPS metadata detected' : 'No GPS marker found'],
                ['SHA-256', sha256],
                ['Extracted EXIF strings', meta.exifStrings.length ? meta.exifStrings.join(' · ') : 'None found'],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-1 sm:grid-cols-3 gap-1 px-4 py-2.5">
                  <dt className="text-[#92929E]">{k}</dt>
                  <dd className="sm:col-span-2 text-[#F4F4F5] font-mono break-all">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}

      {/* Dimension Inspector Table */}
      {tool.workspace === 'img-dimensions' && dimRows.length > 0 && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0B0B0D]/60 text-[#92929E] border-b border-[#292932]">
              <tr>
                <th className="px-4 py-2.5 font-medium">File</th>
                <th className="px-4 py-2.5 font-medium">Width</th>
                <th className="px-4 py-2.5 font-medium">Height</th>
                <th className="px-4 py-2.5 font-medium">Aspect</th>
                <th className="px-4 py-2.5 font-medium">MP</th>
                <th className="px-4 py-2.5 font-medium">Size</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292932] font-mono tabular-nums text-[#F4F4F5]">
              {dimRows.map((row, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-2.5 font-sans truncate max-w-[240px]">{row.name}</td>
                  <td className="px-4 py-2.5">{row.width ? `${row.width} px` : '—'}</td>
                  <td className="px-4 py-2.5">{row.height ? `${row.height} px` : '—'}</td>
                  <td className="px-4 py-2.5 text-[#92929E]">{row.aspectRatio}</td>
                  <td className="px-4 py-2.5 text-[#92929E]">{row.megapixels}</td>
                  <td className="px-4 py-2.5 text-[#92929E]">{formatBytes(row.size)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Transform controls */}
      {!isInspectOnly && files.length > 0 && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
          {(tool.workspace === 'img-compress' || tool.workspace === 'img-batch') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5">
                <span>Output format</span>
                <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP (smallest)</option>
                  <option value="image/png">PNG (lossless)</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Quality ({Math.round(quality * 100)}%)</span>
                <input type="range" min={0.2} max={0.98} step={0.02} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2" />
              </label>
              <label className="space-y-1.5">
                <span>Max width (px)</span>
                <input type="number" min={120} max={8000} value={maxWidth} onChange={(e) => setMaxWidth(Math.max(120, Number(e.target.value)))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums" />
              </label>
              {tool.workspace === 'img-batch' && (
                <label className="space-y-1.5 sm:col-span-3 max-w-xs">
                  <span>Filename prefix</span>
                  <input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
                </label>
              )}
            </div>
          )}

          {tool.workspace === 'img-resize' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#92929E]">
                <label className="space-y-1.5">
                  <span>Width (px)</span>
                  <input type="number" min={1} max={8000} value={targetW} onChange={(e) => handleWidthChange(Math.max(1, Number(e.target.value)))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums" />
                </label>
                <label className="space-y-1.5">
                  <span>Height (px)</span>
                  <input type="number" min={1} max={8000} value={targetH} onChange={(e) => handleHeightChange(Math.max(1, Number(e.target.value)))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums" />
                </label>
                <label className="flex items-center gap-2 text-sm text-[#F4F4F5] pt-5 cursor-pointer">
                  <input type="checkbox" checked={lockRatio} onChange={(e) => setLockRatio(e.target.checked)} className="w-4 h-4 accent-[#9B7BFF]" />
                  Lock aspect ratio
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {[50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={natDims.width === 0}
                    onClick={() => {
                      const w = Math.max(1, Math.round((natDims.width * pct) / 100));
                      const h = Math.max(1, Math.round((natDims.height * pct) / 100));
                      setTargetW(w);
                      setTargetH(h);
                    }}
                    className="px-3 py-1 rounded bg-[#191920] border border-[#292932] hover:border-[#393946] text-xs font-mono text-[#F4F4F5] cursor-pointer"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {tool.workspace === 'img-convert' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5">
                <span>Convert to</span>
                <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="image/jpeg">JPG</option>
                  <option value="image/png">PNG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Quality ({Math.round(quality * 100)}%)</span>
                <input type="range" min={0.4} max={1} step={0.02} value={quality} disabled={format === 'image/png'} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2 disabled:opacity-35" />
              </label>
              {format === 'image/jpeg' && (
                <label className="space-y-1.5">
                  <span>Background fill (for transparency)</span>
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] p-1 cursor-pointer" />
                </label>
              )}
            </div>
          )}

          {tool.workspace === 'img-crop' && primary?.previewUrl && (
            <CropEditor file={primary.file} previewUrl={primary.previewUrl} onCropChange={setCropRect} />
          )}

          {tool.workspace === 'img-rotate' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#92929E] max-w-md">
              <label className="space-y-1.5">
                <span>Rotation</span>
                <select value={rotateDeg} onChange={(e) => setRotateDeg(Number(e.target.value))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value={90}>90° clockwise</option>
                  <option value={180}>180°</option>
                  <option value={270}>270° (90° counter-clockwise)</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Output format</span>
                <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
            </div>
          )}

          {tool.workspace === 'img-flip' && (
            <div className="flex flex-wrap gap-6 text-sm text-[#F4F4F5]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={flipX} onChange={(e) => setFlipX(e.target.checked)} className="w-4 h-4 accent-[#9B7BFF]" />
                Flip horizontally (mirror left/right)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={flipY} onChange={(e) => setFlipY(e.target.checked)} className="w-4 h-4 accent-[#9B7BFF]" />
                Flip vertically (mirror top/bottom)
              </label>
            </div>
          )}

          {tool.workspace === 'img-watermark' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5 sm:col-span-2">
                <span>Watermark text</span>
                <input value={wmText} onChange={(e) => setWmText(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" />
              </label>
              <label className="space-y-1.5">
                <span>Placement</span>
                <select value={wmPos} onChange={(e) => setWmPos(e.target.value as typeof wmPos)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="bottom-right">Bottom right</option>
                  <option value="center">Diagonal center</option>
                  <option value="tiled">Tiled across image</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Color</span>
                <input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] p-1 cursor-pointer" />
              </label>
              <label className="space-y-1.5">
                <span>Font size ({wmSize}px)</span>
                <input type="range" min={14} max={120} value={wmSize} onChange={(e) => setWmSize(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2" />
              </label>
              <label className="space-y-1.5">
                <span>Opacity ({Math.round(wmOpacity * 100)}%)</span>
                <input type="range" min={0.1} max={1} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2" />
              </label>
            </div>
          )}

          {tool.workspace === 'img-exif-remove' && (
            <p className="text-xs text-[#92929E] leading-relaxed">
              Re-encodes your image through the browser Canvas API, discarding EXIF, camera model, timestamp, and embedded GPS tags while keeping visible pixels intact.
            </p>
          )}

          <div className="flex items-center gap-4 pt-1">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleRun()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {processing ? status || 'Processing...' : `Run ${tool.name}`}
            </button>
            {processing && progress > 0 && (
              <span className="text-xs font-mono tabular-nums text-[#92929E]">{progress}%</span>
            )}
          </div>
        </div>
      )}

      {output && (
        <div className="space-y-4">
          <ResultPanel
            output={output}
            onReset={() => setOutput(null)}
            onHandoff={onHandoff}
            nextActions={
              output.mime.startsWith('image/')
                ? [{ label: 'Convert to PDF', toolId: 'images-to-pdf' }]
                : undefined
            }
          />
          {outPreviewUrl && (
            <div className="rounded-lg border border-[#292932] bg-[#131318] p-4 flex justify-center">
              <img
                src={outPreviewUrl}
                alt="Processed preview"
                className="max-h-96 w-auto rounded object-contain bg-[#0B0B0D]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
