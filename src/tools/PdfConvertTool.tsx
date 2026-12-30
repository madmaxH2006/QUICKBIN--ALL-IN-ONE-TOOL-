import { useEffect, useState } from 'react';
import { Copy, Download, Loader2 } from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import { getPdfPageCount, imagesToPdf } from '../lib/pdfEngine';
import { buildSafeHtmlFromPdfPages, extractTextFromPdf, pdfPagesToImages } from '../lib/pdfRender';
import {
  createWorkspaceFile,
  downloadBlob,
  humanizeError,
  parsePageRanges,
  replaceExtension,
  sanitizeFilename,
  stripExtension,
} from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PdfConvertToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onReorderFiles: (from: number, to: number) => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

export function PdfConvertTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onReorderFiles,
  onHandoff,
}: PdfConvertToolProps) {
  const [pageSize, setPageSize] = useState<'auto' | 'A4' | 'Letter' | 'Legal'>('A4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [marginPt, setMarginPt] = useState(18);

  const [imgFormat, setImgFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>(
    (tool.defaultParams?.format as 'image/jpeg' | 'image/png' | 'image/webp') || 'image/jpeg'
  );
  const [scale, setScale] = useState(Number(tool.defaultParams?.scale) || 1.8);
  const [quality, setQuality] = useState(0.9);
  const [pageRange, setPageRange] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [previews, setPreviews] = useState<string[]>([]);
  const [extractedText, setExtractedText] = useState('');
  const [copied, setCopied] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const file = files[0]?.file ?? null;

  // Clipboard paste support inside Screenshot to PDF / Images to PDF
  useEffect(() => {
    if (tool.workspace !== 'images-to-pdf') return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
      const pasted = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith('image/')
      );
      if (pasted.length > 0) {
        e.preventDefault();
        void Promise.all(pasted.map((f) => createWorkspaceFile(f))).then(onAddFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tool.workspace, onAddFiles]);

  useEffect(() => {
    setOutput(null);
    setError(null);
    setPreviews([]);
    setExtractedText('');
    if (!file || tool.workspace === 'images-to-pdf') return;
    void getPdfPageCount(file)
      .then((c) => setPageCount(c))
      .catch((err) => setError(humanizeError(err)));
  }, [file, tool.workspace]);

  const handleRun = async () => {
    setError(null);
    setOutput(null);
    setPreviews([]);
    setExtractedText('');
    setProcessing(true);
    setProgress(5);

    try {
      if (tool.workspace === 'images-to-pdf') {
        if (files.length === 0) throw new Error('Add at least one image first.');
        const blob = await imagesToPdf(
          files.map((f) => f.file),
          {
            pageSize,
            orientation,
            marginPt,
            onProgress: (p, l) => {
              setProgress(p);
              setStatus(l);
            },
          }
        );
        setOutput({
          blob,
          filename: tool.id === 'screenshot-to-pdf' ? 'screenshots.pdf' : 'images.pdf',
          mime: 'application/pdf',
          size: blob.size,
          originalSize: files.reduce((a, b) => a + b.size, 0),
          summary: `${files.length} ${files.length === 1 ? 'image' : 'images'} embedded`,
        });
      } else if (!file) {
        throw new Error('Select a PDF file first.');
      } else if (tool.workspace === 'pdf-to-images') {
        const indices = pageRange.trim()
          ? (() => {
              const p = parsePageRanges(pageRange, pageCount, { dedupe: true });
              if (p.error) throw new Error(p.error);
              return p.indices;
            })()
          : Array.from({ length: pageCount }, (_, i) => i);

        const res = await pdfPagesToImages(file, {
          pageIndices: indices,
          format: imgFormat,
          scale,
          quality,
          onProgress: (p, l) => {
            setProgress(p);
            setStatus(l);
          },
        });
        setPreviews(res.previews);
        if (res.count === 1 && res.singleBlob && res.singleName) {
          setOutput({
            blob: res.singleBlob,
            filename: res.singleName,
            mime: imgFormat,
            size: res.singleBlob.size,
            summary: '1 rendered page',
          });
        } else {
          setOutput({
            blob: res.zipBlob,
            filename: replaceExtension(`${stripExtension(sanitizeFilename(file.name))}_images`, 'zip'),
            mime: 'application/zip',
            size: res.zipBlob.size,
            summary: `${res.count} rendered images inside ZIP`,
          });
        }
      } else if (tool.workspace === 'pdf-to-text') {
        setStatus('Extracting selectable text...');
        const res = await extractTextFromPdf(file, setProgress);
        setExtractedText(res.fullText);
        const blob = new Blob([res.fullText], { type: 'text/plain;charset=utf-8' });
        setOutput({
          blob,
          filename: replaceExtension(file.name, 'txt'),
          mime: 'text/plain',
          size: blob.size,
          summary: `${res.pages.length} pages extracted`,
        });
      } else {
        setStatus('Converting PDF text to HTML...');
        const res = await extractTextFromPdf(file, setProgress);
        const html = buildSafeHtmlFromPdfPages(stripExtension(sanitizeFilename(file.name)), res.pages);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        setExtractedText(html);
        setOutput({
          blob,
          filename: replaceExtension(file.name, 'html'),
          mime: 'text/html',
          size: blob.size,
          summary: `${res.pages.length} page sections exported`,
        });
      }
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
        multiple={tool.multiple}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onReorder={tool.multiple ? onReorderFiles : undefined}
        hint={
          tool.workspace === 'images-to-pdf'
            ? 'Drop images, browse files, or paste screenshots directly with Ctrl+V / Cmd+V.'
            : undefined
        }
      />

      {files.length > 0 && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
          {tool.workspace === 'images-to-pdf' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5">
                <span>Page size</span>
                <select value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="A4">A4 (recommended)</option>
                  <option value="Letter">US Letter</option>
                  <option value="Legal">US Legal</option>
                  <option value="auto">Fit to image size</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Orientation</span>
                <select value={orientation} onChange={(e) => setOrientation(e.target.value as typeof orientation)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="auto">Auto per image</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Margin ({marginPt} pt)</span>
                <input type="range" min={0} max={54} value={marginPt} onChange={(e) => setMarginPt(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2" />
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-to-images' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-[#92929E]">
              <label className="space-y-1.5">
                <span>Output format</span>
                <select value={imgFormat} onChange={(e) => setImgFormat(e.target.value as typeof imgFormat)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]">
                  <option value="image/jpeg">JPG</option>
                  <option value="image/png">PNG (lossless)</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span>Render scale ({scale.toFixed(1)}×)</span>
                <input type="range" min={1} max={3} step={0.25} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2" />
              </label>
              <label className="space-y-1.5">
                <span>Quality ({Math.round(quality * 100)}%)</span>
                <input type="range" min={0.4} max={1} step={0.05} value={quality} disabled={imgFormat === 'image/png'} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-[#9B7BFF] mt-2 disabled:opacity-35" />
              </label>
              <label className="space-y-1.5">
                <span>Pages (blank = all {pageCount})</span>
                <input value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="e.g. 1-3, 5" className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono" />
              </label>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center gap-4">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleRun()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {processing ? status || 'Converting...' : `Convert with ${tool.name}`}
            </button>
            {processing && (
              <span className="text-xs font-mono tabular-nums text-[#92929E]">{progress}%</span>
            )}
          </div>
        </div>
      )}

      {output && (
        <div className="space-y-4">
          <ResultPanel
            output={output}
            onReset={() => {
              setOutput(null);
              setPreviews([]);
              setExtractedText('');
            }}
            onHandoff={onHandoff}
            nextActions={
              output.mime === 'application/pdf'
                ? [
                    { label: 'Compress PDF', toolId: 'compress-pdf' },
                    { label: 'Add Page Numbers', toolId: 'add-page-numbers' },
                  ]
                : undefined
            }
          />

          {previews.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {previews.map((src, i) => (
                <div key={i} className="rounded-md overflow-hidden border border-[#292932] bg-[#131318]">
                  <img src={src} alt={`Exported page preview ${i + 1}`} className="w-full h-40 object-contain bg-white" />
                </div>
              ))}
            </div>
          )}

          {extractedText && (
            <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#292932]">
                <span className="text-xs font-medium text-[#92929E]">Extracted output preview</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(extractedText);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#9B7BFF] hover:text-[#AD92FF] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBlob(output.blob, output.filename)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#F4F4F5] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download
                  </button>
                </div>
              </div>
              <pre className="p-4 text-xs font-mono text-[#F4F4F5] max-h-96 overflow-auto whitespace-pre-wrap leading-relaxed">
                {extractedText.slice(0, 12000)}
                {extractedText.length > 12000 && '\n\n... (Preview truncated; download file for complete content.)'}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
