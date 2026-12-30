import { useEffect, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { RedactEditor } from '../components/RedactEditor';
import { ResultPanel } from '../components/ResultPanel';
import { SignaturePad } from '../components/SignaturePad';
import {
  addBatesNumbering,
  addHeadersFootersToPdf,
  addImageOverlayToPdf,
  addPageNumbersToPdf,
  addTextToPdf,
  addWatermarkToPdf,
  cropPdfPages,
  getPdfPageCount,
  suggestPdfFilename,
} from '../lib/pdfEngine';
import { redactPdfDestructive, type RedactionBox } from '../lib/pdfRender';
import { humanizeError, parsePageRanges } from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PdfEditToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

export function PdfEditTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: PdfEditToolProps) {
  const [pageCount, setPageCount] = useState(0);
  const [targetRange, setTargetRange] = useState('');

  // Text / Watermark
  const [textValue, setTextValue] = useState(
    tool.workspace === 'pdf-watermark' ? 'CONFIDENTIAL' : 'Name: \nReg No: '
  );
  const [fontSize, setFontSize] = useState(tool.workspace === 'pdf-watermark' ? 42 : 14);
  const [colorHex, setColorHex] = useState(tool.workspace === 'pdf-watermark' ? '#4B5563' : '#111827');
  const [xPct, setXPct] = useState(tool.workspace === 'pdf-sign' ? 62 : 10);
  const [yPct, setYPct] = useState(tool.workspace === 'pdf-sign' ? 82 : 10);
  const [widthPct, setWidthPct] = useState(24);
  const [opacity, setOpacity] = useState(0.28);
  const [angle, setAngle] = useState(40);
  const [wmPos, setWmPos] = useState<'center' | 'tiled'>('center');

  // Page numbers / Bates / Headers
  const [numPos, setNumPos] = useState<'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right'>('bottom-center');
  const [numFormat, setNumFormat] = useState<'number' | 'page-of' | 'slash'>('page-of');
  const [startNum, setStartNum] = useState(1);
  const [skipFirst, setSkipFirst] = useState(false);
  const [batesPrefix, setBatesPrefix] = useState('LPU-');
  const [batesSuffix, setBatesSuffix] = useState('');
  const [batesDigits, setBatesDigits] = useState(4);
  const [headerLeft, setHeaderLeft] = useState('');
  const [headerCenter, setHeaderCenter] = useState('');
  const [headerRight, setHeaderRight] = useState('');
  const [footerLeft, setFooterLeft] = useState('');
  const [footerCenter, setFooterCenter] = useState('Page {page} of {total}');
  const [footerRight, setFooterRight] = useState('');

  // Image / Signature / Redact / Crop
  const [sigBlob, setSigBlob] = useState<Blob | null>(null);
  const [sigMime, setSigMime] = useState('image/png');
  const [overlayFile, setOverlayFile] = useState<File | null>(null);
  const [redactBoxes, setRedactBoxes] = useState<RedactionBox[]>([]);
  const [cropMargins, setCropMargins] = useState({ top: 24, right: 24, bottom: 24, left: 24 });

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const file = files[0]?.file ?? null;

  useEffect(() => {
    setOutput(null);
    setError(null);
    setRedactBoxes([]);
    if (!file) {
      setPageCount(0);
      return;
    }
    void getPdfPageCount(file)
      .then((c) => {
        setPageCount(c);
        setTargetRange(tool.workspace === 'pdf-sign' ? String(c) : '');
      })
      .catch((err) => setError(humanizeError(err)));
  }, [file, tool.workspace]);

  const resolvePageIndices = (): number[] => {
    if (!targetRange.trim()) return Array.from({ length: pageCount }, (_, i) => i);
    const parsed = parsePageRanges(targetRange, pageCount, { dedupe: true });
    if (parsed.error) throw new Error(parsed.error);
    return parsed.indices;
  };

  const handleRun = async () => {
    if (!file) return;
    setError(null);
    setOutput(null);
    setProcessing(true);
    setProgress(15);
    try {
      let blob: Blob;
      let suffix = 'edited';
      let summary: string | undefined;

      if (tool.workspace === 'pdf-add-text') {
        blob = await addTextToPdf(file, {
          text: textValue,
          pageIndices: resolvePageIndices(),
          xPercent: xPct,
          yPercent: yPct,
          fontSize,
          colorHex,
        });
        suffix = 'annotated';
      } else if (tool.workspace === 'pdf-add-image') {
        if (!overlayFile) throw new Error('Upload a PNG or JPG image to place on the PDF.');
        let mime = overlayFile.type === 'image/png' ? 'image/png' : 'image/jpeg';
        let imgBlob: Blob = overlayFile;
        if (overlayFile.type !== 'image/png' && overlayFile.type !== 'image/jpeg') {
          const url = URL.createObjectURL(overlayFile);
          try {
            const img = await new Promise<HTMLImageElement>((res, rej) => {
              const el = new Image();
              el.onload = () => res(el);
              el.onerror = () => rej(new Error('Could not decode overlay image.'));
              el.src = url;
            });
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d')?.drawImage(img, 0, 0);
            imgBlob = await new Promise<Blob>((res, rej) =>
              c.toBlob((b) => (b ? res(b) : rej(new Error('Image encode failed'))), 'image/png')
            );
            mime = 'image/png';
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        blob = await addImageOverlayToPdf(file, imgBlob, mime, {
          pageIndices: resolvePageIndices(),
          xPercent: xPct,
          yPercent: yPct,
          widthPercent: widthPct,
        });
        suffix = 'with_image';
      } else if (tool.workspace === 'pdf-watermark') {
        blob = await addWatermarkToPdf(file, {
          text: textValue,
          fontSize,
          opacity,
          angle,
          colorHex,
          position: wmPos,
        });
        suffix = 'watermarked';
      } else if (tool.workspace === 'pdf-page-numbers') {
        blob = await addPageNumbersToPdf(file, {
          position: numPos,
          format: numFormat,
          startNumber: startNum,
          skipFirst,
          fontSize: Math.min(24, Math.max(7, fontSize)),
          colorHex,
        });
        suffix = 'numbered';
      } else if (tool.workspace === 'pdf-bates') {
        blob = await addBatesNumbering(file, {
          prefix: batesPrefix,
          suffix: batesSuffix,
          startNumber: startNum,
          digits: batesDigits,
          position:
            numPos === 'bottom-left' || numPos === 'top-right' ? numPos : 'bottom-right',
          fontSize: Math.min(20, Math.max(7, fontSize)),
        });
        suffix = 'bates';
      } else if (tool.workspace === 'pdf-headers') {
        blob = await addHeadersFootersToPdf(file, {
          headerLeft,
          headerCenter,
          headerRight,
          footerLeft,
          footerCenter,
          footerRight,
          fontSize: Math.min(18, Math.max(7, fontSize)),
          skipFirst,
        });
        suffix = 'headers';
      } else if (tool.workspace === 'pdf-sign') {
        if (!sigBlob) throw new Error('Draw or upload a signature first.');
        blob = await addImageOverlayToPdf(file, sigBlob, sigMime, {
          pageIndices: resolvePageIndices(),
          xPercent: xPct,
          yPercent: yPct,
          widthPercent: widthPct,
        });
        suffix = 'signed';
      } else if (tool.workspace === 'pdf-redact') {
        if (redactBoxes.length === 0) {
          throw new Error('Draw at least one black redaction rectangle on a page before applying.');
        }
        blob = await redactPdfDestructive(file, redactBoxes, {
          scale: 2.0,
          onProgress: (p, l) => {
            setProgress(p);
            setStatus(l);
          },
        });
        suffix = 'redacted';
        summary = `${redactBoxes.length} areas permanently flattened & metadata wiped`;
      } else {
        blob = await cropPdfPages(file, cropMargins, resolvePageIndices());
        suffix = 'cropped';
      }

      setOutput({
        blob,
        filename: suggestPdfFilename(file.name, suffix),
        mime: 'application/pdf',
        size: blob.size,
        originalSize: file.size,
        summary,
      });
    } catch (err) {
      setError(humanizeError(err));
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
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
      />

      {file && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
          {tool.workspace === 'pdf-add-text' && (
            <div className="space-y-4">
              <label className="block space-y-1.5 text-xs text-[#92929E]">
                <span>Text to place (supports multiple lines)</span>
                <textarea
                  rows={3}
                  value={textValue}
                  onChange={(e) => setTextValue(e.target.value)}
                  className="w-full rounded-md bg-[#0B0B0D] border border-[#292932] px-3 py-2 text-sm text-[#F4F4F5]"
                />
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#92929E]">
                <label className="space-y-1.5">
                  <span>Left ({xPct}%)</span>
                  <input type="range" min={0} max={90} value={xPct} onChange={(e) => setXPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Top ({yPct}%)</span>
                  <input type="range" min={2} max={95} value={yPct} onChange={(e) => setYPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Font size</span>
                  <input type="number" min={6} max={96} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2 text-sm text-[#F4F4F5] font-mono" />
                </label>
                <label className="space-y-1.5">
                  <span>Color</span>
                  <input type="color" value={colorHex} onChange={(e) => setColorHex(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] p-1 cursor-pointer" />
                </label>
              </div>
              <label className="block space-y-1.5 text-xs text-[#92929E] max-w-xs">
                <span>Pages (blank for all {pageCount})</span>
                <input type="text" value={targetRange} onChange={(e) => setTargetRange(e.target.value)} placeholder="All pages" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-add-image' && (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[#393946] bg-[#0B0B0D] px-4 py-6 text-center cursor-pointer hover:border-[#9B7BFF]/70">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setOverlayFile(e.target.files?.[0] ?? null)}
                />
                <Upload className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
                <span className="text-xs text-[#F4F4F5]">
                  {overlayFile ? overlayFile.name : 'Choose PNG, JPG, or WebP image to embed'}
                </span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#92929E]">
                <label className="space-y-1.5">
                  <span>Left ({xPct}%)</span>
                  <input type="range" min={0} max={90} value={xPct} onChange={(e) => setXPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Top ({yPct}%)</span>
                  <input type="range" min={0} max={92} value={yPct} onChange={(e) => setYPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Width ({widthPct}%)</span>
                  <input type="range" min={5} max={90} value={widthPct} onChange={(e) => setWidthPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Pages (blank = all)</span>
                  <input type="text" value={targetRange} onChange={(e) => setTargetRange(e.target.value)} placeholder="1" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2 text-sm text-[#F4F4F5] font-mono" />
                </label>
              </div>
            </div>
          )}

          {tool.workspace === 'pdf-watermark' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 text-xs text-[#92929E]">
                  <span>Watermark text</span>
                  <input type="text" value={textValue} onChange={(e) => setTextValue(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" />
                </label>
                <label className="space-y-1.5 text-xs text-[#92929E]">
                  <span>Layout</span>
                  <select value={wmPos} onChange={(e) => setWmPos(e.target.value as 'center' | 'tiled')} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                    <option value="center">Single diagonal center</option>
                    <option value="tiled">Repeated tiled pattern</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#92929E]">
                <label className="space-y-1.5">
                  <span>Opacity ({Math.round(opacity * 100)}%)</span>
                  <input type="range" min={0.08} max={0.9} step={0.02} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Angle ({angle}°)</span>
                  <input type="range" min={-60} max={60} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
                </label>
                <label className="space-y-1.5">
                  <span>Font size</span>
                  <input type="number" min={12} max={120} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2 text-sm text-[#F4F4F5] font-mono" />
                </label>
                <label className="space-y-1.5">
                  <span>Color</span>
                  <input type="color" value={colorHex} onChange={(e) => setColorHex(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] p-1 cursor-pointer" />
                </label>
              </div>
            </div>
          )}

          {tool.workspace === 'pdf-page-numbers' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5">
                <span>Position</span>
                <select value={numPos} onChange={(e) => setNumPos(e.target.value as typeof numPos)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2.5 text-sm text-[#F4F4F5]">
                  <option value="bottom-center">Bottom center</option>
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                  <option value="top-center">Top center</option>
                  <option value="top-right">Top right</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Format</span>
                <select value={numFormat} onChange={(e) => setNumFormat(e.target.value as typeof numFormat)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2.5 text-sm text-[#F4F4F5]">
                  <option value="page-of">Page 1 of N</option>
                  <option value="slash">1 / N</option>
                  <option value="number">1, 2, 3...</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Start number</span>
                <input type="number" min={1} value={startNum} onChange={(e) => setStartNum(Math.max(1, Number(e.target.value)))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
              <label className="flex items-center gap-2 text-sm text-[#F4F4F5] pt-5 cursor-pointer">
                <input type="checkbox" checked={skipFirst} onChange={(e) => setSkipFirst(e.target.checked)} className="w-4 h-4 accent-[#9B7BFF]" />
                Skip cover page
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-bates' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5">
                <span>Prefix</span>
                <input type="text" value={batesPrefix} onChange={(e) => setBatesPrefix(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
              <label className="space-y-1.5">
                <span>Start number</span>
                <input type="number" min={1} value={startNum} onChange={(e) => setStartNum(Math.max(1, Number(e.target.value)))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
              <label className="space-y-1.5">
                <span>Digits</span>
                <input type="number" min={2} max={8} value={batesDigits} onChange={(e) => setBatesDigits(Math.max(2, Math.min(8, Number(e.target.value))))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
              <label className="space-y-1.5">
                <span>Suffix</span>
                <input type="text" value={batesSuffix} onChange={(e) => setBatesSuffix(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-headers' && (
            <div className="space-y-4">
              <p className="text-xs text-[#92929E]">
                Use <span className="font-mono text-[#F4F4F5]">{'{page}'}</span> and{' '}
                <span className="font-mono text-[#F4F4F5]">{'{total}'}</span> tokens anywhere.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#92929E]">
                <label className="space-y-1"><span>Header left</span><input value={headerLeft} onChange={(e) => setHeaderLeft(e.target.value)} placeholder="Course code" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" /></label>
                <label className="space-y-1"><span>Header center</span><input value={headerCenter} onChange={(e) => setHeaderCenter(e.target.value)} placeholder="Assignment title" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" /></label>
                <label className="space-y-1"><span>Header right</span><input value={headerRight} onChange={(e) => setHeaderRight(e.target.value)} placeholder="Date" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" /></label>
                <label className="space-y-1"><span>Footer left</span><input value={footerLeft} onChange={(e) => setFooterLeft(e.target.value)} placeholder="Name / Reg No" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" /></label>
                <label className="space-y-1"><span>Footer center</span><input value={footerCenter} onChange={(e) => setFooterCenter(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" /></label>
                <label className="space-y-1"><span>Footer right</span><input value={footerRight} onChange={(e) => setFooterRight(e.target.value)} placeholder="Section" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]" /></label>
              </div>
              <label className="flex items-center gap-2 text-sm text-[#F4F4F5] cursor-pointer">
                <input type="checkbox" checked={skipFirst} onChange={(e) => setSkipFirst(e.target.checked)} className="w-4 h-4 accent-[#9B7BFF]" />
                Skip first page (cover sheet)
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-sign' && (
            <div className="space-y-5">
              <SignaturePad
                onSignatureChange={(b, m) => {
                  setSigBlob(b);
                  setSigMime(m);
                }}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#92929E]">
                <label className="space-y-1.5"><span>Left ({xPct}%)</span><input type="range" min={0} max={85} value={xPct} onChange={(e) => setXPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" /></label>
                <label className="space-y-1.5"><span>Top ({yPct}%)</span><input type="range" min={0} max={92} value={yPct} onChange={(e) => setYPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" /></label>
                <label className="space-y-1.5"><span>Width ({widthPct}%)</span><input type="range" min={8} max={50} value={widthPct} onChange={(e) => setWidthPct(Number(e.target.value))} className="w-full accent-[#9B7BFF]" /></label>
                <label className="space-y-1.5"><span>Pages (1–{pageCount})</span><input value={targetRange} onChange={(e) => setTargetRange(e.target.value)} placeholder={String(pageCount || 1)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2.5 text-sm text-[#F4F4F5] font-mono" /></label>
              </div>
            </div>
          )}

          {tool.workspace === 'pdf-redact' && (
            <RedactEditor file={file} boxes={redactBoxes} onBoxesChange={setRedactBoxes} />
          )}

          {tool.workspace === 'pdf-crop' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#92929E]">
                {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                  <label key={side} className="space-y-1.5">
                    <span className="capitalize">{side} trim (pt)</span>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={cropMargins[side]}
                      onChange={(e) =>
                        setCropMargins((prev) => ({
                          ...prev,
                          [side]: Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums"
                    />
                  </label>
                ))}
              </div>
              <label className="block space-y-1.5 text-xs text-[#92929E] max-w-xs">
                <span>Pages (blank for all {pageCount})</span>
                <input value={targetRange} onChange={(e) => setTargetRange(e.target.value)} placeholder="All pages" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3 py-2.5">
              {error}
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
              {processing
                ? status || 'Applying...'
                : tool.workspace === 'pdf-redact'
                ? 'Permanently redact & export'
                : `Apply ${tool.name}`}
            </button>
            {processing && progress > 0 && (
              <span className="text-xs font-mono tabular-nums text-[#92929E]">{progress}%</span>
            )}
          </div>
        </div>
      )}

      {output && (
        <ResultPanel
          output={output}
          onReset={() => setOutput(null)}
          onHandoff={onHandoff}
          nextActions={[
            { label: 'Compress PDF', toolId: 'compress-pdf' },
            { label: 'Inspect metadata', toolId: 'pdf-metadata-viewer' },
          ]}
        />
      )}
    </div>
  );
}
