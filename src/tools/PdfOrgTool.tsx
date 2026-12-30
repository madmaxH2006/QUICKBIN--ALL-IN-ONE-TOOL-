import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Loader2,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import {
  getPdfPageCount,
  mergeFilesToPdf,
  organizePdfPages,
  PAGE_SIZES,
  resizePdfPages,
  splitPdfToZip,
  suggestPdfFilename,
} from '../lib/pdfEngine';
import { renderPdfThumbnails } from '../lib/pdfRender';
import { humanizeError, parsePageRanges, replaceExtension, stripExtension, sanitizeFilename } from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PdfOrgToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onReorderFiles: (from: number, to: number) => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

interface OrgPageItem {
  key: string;
  sourceIndex: number;
  pageNumber: number;
  thumb?: string;
  rotateBy: number;
}

export function PdfOrgTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onReorderFiles,
  onHandoff,
}: PdfOrgToolProps) {
  const [pageCount, setPageCount] = useState(0);
  const [thumbsLoading, setThumbsLoading] = useState(false);
  const [orgPages, setOrgPages] = useState<OrgPageItem[]>([]);
  const [rangeText, setRangeText] = useState('');
  const [splitMode, setSplitMode] = useState<'every' | 'ranges'>('every');
  const [everyN, setEveryN] = useState(1);
  const [duplicateRange, setDuplicateRange] = useState('1');
  const [duplicateCopies, setDuplicateCopies] = useState(2);
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [targetSize, setTargetSize] = useState<keyof typeof PAGE_SIZES>('A4');
  const [resizeOrient, setResizeOrient] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [resizeMargin, setResizeMargin] = useState(16);
  const [mergePageSize, setMergePageSize] = useState<'auto' | 'A4' | 'Letter'>('auto');
  const [mergePageNums, setMergePageNums] = useState(Boolean(tool.defaultParams?.assignmentMode));

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const primaryFile = files[0]?.file ?? null;
  const needsThumbs = [
    'pdf-reorder',
    'pdf-rotate',
    'pdf-organize',
    'pdf-delete',
    'pdf-extract',
    'pdf-reverse',
  ].includes(tool.workspace);

  useEffect(() => {
    setOutput(null);
    setError(null);
    if (!primaryFile || tool.workspace === 'pdf-merge') {
      setPageCount(0);
      setOrgPages([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const count = await getPdfPageCount(primaryFile);
        if (cancelled) return;
        setPageCount(count);
        setRangeText(count > 1 ? `1-${Math.min(count, 2)}` : '1');
        if (needsThumbs) {
          const initial: OrgPageItem[] = Array.from({ length: count }, (_, idx) => ({
            key: `p-${idx}-${Date.now()}`,
            sourceIndex: idx,
            pageNumber: idx + 1,
            rotateBy: 0,
          }));
          setOrgPages(tool.workspace === 'pdf-reverse' ? [...initial].reverse() : initial);
          setThumbsLoading(true);
          const thumbs = await renderPdfThumbnails(primaryFile, { maxPages: 48, scale: 0.28 });
          if (cancelled) return;
          setOrgPages((prev) =>
            prev.map((item) => ({
              ...item,
              thumb: thumbs.find((t) => t.pageNumber === item.pageNumber)?.dataUrl,
            }))
          );
          setThumbsLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(humanizeError(err));
          setThumbsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [primaryFile, tool.workspace, needsThumbs]);

  const moveOrgPage = (from: number, to: number) => {
    setOrgPages((prev) => {
      if (to < 0 || to >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  };

  const rotateOrgPage = (key: string, delta: number) => {
    setOrgPages((prev) =>
      prev.map((p) => (p.key === key ? { ...p, rotateBy: (p.rotateBy + delta) % 360 } : p))
    );
  };

  const duplicateOrgPage = (idx: number) => {
    setOrgPages((prev) => {
      const target = prev[idx];
      const clone: OrgPageItem = { ...target, key: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` };
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      return copy;
    });
  };

  const deleteOrgPage = (key: string) => {
    setOrgPages((prev) => (prev.length > 1 ? prev.filter((p) => p.key !== key) : prev));
  };

  const handleProcess = async () => {
    setError(null);
    setOutput(null);
    setProcessing(true);
    setProgress(5);
    try {
      if (tool.workspace === 'pdf-merge') {
        if (files.length < 2) {
          throw new Error('Add at least 2 files to merge into a single PDF.');
        }
        const blob = await mergeFilesToPdf(
          files.map((f) => f.file),
          {
            pageSize: mergePageSize,
            addPageNumbers: mergePageNums,
            onProgress: (p, l) => {
              setProgress(p);
              setStatusText(l);
            },
          }
        );
        const totalIn = files.reduce((a, b) => a + b.size, 0);
        setOutput({
          blob,
          filename: tool.id === 'assignment-merger' ? 'assignment_merged.pdf' : 'merged.pdf',
          mime: 'application/pdf',
          size: blob.size,
          originalSize: totalIn,
          summary: `${files.length} files combined`,
        });
      } else if (!primaryFile) {
        throw new Error('Please add a PDF file first.');
      } else if (tool.workspace === 'pdf-split') {
        const groups: number[][] = [];
        if (splitMode === 'every') {
          const step = Math.max(1, everyN);
          for (let i = 0; i < pageCount; i += step) {
            groups.push(Array.from({ length: Math.min(step, pageCount - i) }, (_, k) => i + k));
          }
        } else {
          const chunks = rangeText.split(',').map((s) => s.trim()).filter(Boolean);
          if (chunks.length === 0) throw new Error('Enter at least one range such as "1-2, 3-5, 6".');
          for (const chunk of chunks) {
            const parsed = parsePageRanges(chunk, pageCount);
            if (parsed.error) throw new Error(parsed.error);
            groups.push(parsed.indices);
          }
        }
        const zipBlob = await splitPdfToZip(primaryFile, groups, (p, l) => {
          setProgress(p);
          setStatusText(l);
        });
        setOutput({
          blob: zipBlob,
          filename: replaceExtension(`${stripExtension(sanitizeFilename(primaryFile.name))}_split`, 'zip'),
          mime: 'application/zip',
          size: zipBlob.size,
          summary: `${groups.length} PDF files inside ZIP`,
        });
      } else if (tool.workspace === 'pdf-extract') {
        const parsed = parsePageRanges(rangeText, pageCount);
        if (parsed.error) throw new Error(parsed.error);
        const blob = await organizePdfPages(
          primaryFile,
          parsed.indices.map((idx) => ({ sourceIndex: idx, rotateBy: 0 })),
          (p, l) => {
            setProgress(p);
            setStatusText(l);
          }
        );
        setOutput({
          blob,
          filename: suggestPdfFilename(primaryFile.name, 'extracted'),
          mime: 'application/pdf',
          size: blob.size,
          originalSize: primaryFile.size,
          summary: `${parsed.indices.length} pages extracted`,
        });
      } else if (tool.workspace === 'pdf-delete') {
        const parsed = parsePageRanges(rangeText, pageCount, { dedupe: true });
        if (parsed.error) throw new Error(parsed.error);
        const dropSet = new Set(parsed.indices);
        const keep = Array.from({ length: pageCount }, (_, idx) => idx).filter((i) => !dropSet.has(i));
        if (keep.length === 0) throw new Error('Cannot delete every page in the PDF.');
        const blob = await organizePdfPages(
          primaryFile,
          keep.map((idx) => ({ sourceIndex: idx, rotateBy: 0 })),
          (p, l) => {
            setProgress(p);
            setStatusText(l);
          }
        );
        setOutput({
          blob,
          filename: suggestPdfFilename(primaryFile.name, 'trimmed'),
          mime: 'application/pdf',
          size: blob.size,
          originalSize: primaryFile.size,
          summary: `${dropSet.size} removed · ${keep.length} kept`,
        });
      } else if (tool.workspace === 'pdf-rotate') {
        const target = rangeText.trim()
          ? parsePageRanges(rangeText, pageCount, { dedupe: true })
          : { indices: Array.from({ length: pageCount }, (_, i) => i) };
        if ('error' in target && target.error) throw new Error(target.error);
        const rotateSet = new Set(target.indices);
        const plan = orgPages.map((p) => ({
          sourceIndex: p.sourceIndex,
          rotateBy: p.rotateBy || (rotateSet.has(p.sourceIndex) ? rotateAngle : 0),
        }));
        const blob = await organizePdfPages(primaryFile, plan, (p, l) => {
          setProgress(p);
          setStatusText(l);
        });
        setOutput({
          blob,
          filename: suggestPdfFilename(primaryFile.name, 'rotated'),
          mime: 'application/pdf',
          size: blob.size,
          originalSize: primaryFile.size,
        });
      } else if (tool.workspace === 'pdf-resize') {
        setStatusText(`Scaling pages to ${targetSize}...`);
        const blob = await resizePdfPages(primaryFile, targetSize, resizeOrient, resizeMargin);
        setOutput({
          blob,
          filename: suggestPdfFilename(primaryFile.name, targetSize.toLowerCase()),
          mime: 'application/pdf',
          size: blob.size,
          originalSize: primaryFile.size,
          summary: `${pageCount} pages resized to ${targetSize}`,
        });
      } else if (tool.workspace === 'pdf-duplicate') {
        const parsed = parsePageRanges(duplicateRange, pageCount, { dedupe: true });
        if (parsed.error) throw new Error(parsed.error);
        const dupSet = new Set(parsed.indices);
        const plan: Array<{ sourceIndex: number; rotateBy: number }> = [];
        for (let i = 0; i < pageCount; i++) {
          const reps = dupSet.has(i) ? Math.max(2, duplicateCopies) : 1;
          for (let r = 0; r < reps; r++) plan.push({ sourceIndex: i, rotateBy: 0 });
        }
        const blob = await organizePdfPages(primaryFile, plan, (p, l) => {
          setProgress(p);
          setStatusText(l);
        });
        setOutput({
          blob,
          filename: suggestPdfFilename(primaryFile.name, 'duplicated'),
          mime: 'application/pdf',
          size: blob.size,
          originalSize: primaryFile.size,
          summary: `${plan.length} total pages`,
        });
      } else {
        // pdf-reorder, pdf-reverse, pdf-organize
        const blob = await organizePdfPages(
          primaryFile,
          orgPages.map((p) => ({ sourceIndex: p.sourceIndex, rotateBy: p.rotateBy })),
          (p, l) => {
            setProgress(p);
            setStatusText(l);
          }
        );
        const suffix =
          tool.workspace === 'pdf-reverse'
            ? 'reversed'
            : tool.workspace === 'pdf-reorder'
            ? 'reordered'
            : 'organized';
        setOutput({
          blob,
          filename: suggestPdfFilename(primaryFile.name, suffix),
          mime: 'application/pdf',
          size: blob.size,
          originalSize: primaryFile.size,
          summary: `${orgPages.length} pages saved`,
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
        onAddFiles={(next) => {
          onAddFiles(next);
          setOutput(null);
        }}
        onRemoveFile={onRemoveFile}
        onClearAll={() => {
          onClearAll();
          setOutput(null);
          setError(null);
        }}
        onReorder={tool.multiple ? onReorderFiles : undefined}
        hint={
          tool.id === 'assignment-merger'
            ? 'Drop PDF cover pages, lab sheets, and PNG/JPG screenshots together, then drag to reorder.'
            : undefined
        }
      />

      {/* Contextual configuration */}
      {files.length > 0 && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
          {tool.workspace === 'pdf-merge' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Page size for included images</span>
                <select
                  value={mergePageSize}
                  onChange={(e) => setMergePageSize(e.target.value as 'auto' | 'A4' | 'Letter')}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]"
                >
                  <option value="auto">Match original dimensions</option>
                  <option value="A4">Fit images to A4</option>
                  <option value="Letter">Fit images to US Letter</option>
                </select>
              </label>
              <label className="flex items-center gap-2.5 text-sm text-[#F4F4F5] pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mergePageNums}
                  onChange={(e) => setMergePageNums(e.target.checked)}
                  className="w-4 h-4 accent-[#9B7BFF]"
                />
                Add subtle page numbers (1 / N)
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-split' && pageCount > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-1 p-1 rounded-md bg-[#0B0B0D] border border-[#292932] w-fit">
                <button
                  type="button"
                  onClick={() => setSplitMode('every')}
                  className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                    splitMode === 'every' ? 'bg-[#191920] text-[#F4F4F5]' : 'text-[#92929E]'
                  }`}
                >
                  Every N pages
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('ranges')}
                  className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                    splitMode === 'ranges' ? 'bg-[#191920] text-[#F4F4F5]' : 'text-[#92929E]'
                  }`}
                >
                  Custom ranges
                </button>
              </div>
              {splitMode === 'every' ? (
                <label className="block space-y-1.5 text-xs text-[#92929E] max-w-xs">
                  <span>Pages per file (document has {pageCount} pages)</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, pageCount)}
                    value={everyN}
                    onChange={(e) => setEveryN(Math.max(1, Number(e.target.value)))}
                    className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums"
                  />
                </label>
              ) : (
                <label className="block space-y-1.5 text-xs text-[#92929E]">
                  <span>Ranges separated by commas (e.g. 1-3, 4-5, 6)</span>
                  <input
                    type="text"
                    value={rangeText}
                    onChange={(e) => setRangeText(e.target.value)}
                    placeholder="1-3, 4-6"
                    className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono"
                  />
                </label>
              )}
            </div>
          )}

          {(tool.workspace === 'pdf-extract' || tool.workspace === 'pdf-delete') && pageCount > 0 && (
            <label className="block space-y-1.5 text-xs text-[#92929E] max-w-md">
              <span>
                {tool.workspace === 'pdf-extract'
                  ? `Pages to extract (1–${pageCount}, e.g. 1-3, 5)`
                  : `Pages to delete (1–${pageCount}, e.g. 2, 4-5)`}
              </span>
              <input
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono"
              />
            </label>
          )}

          {tool.workspace === 'pdf-rotate' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Rotation angle</span>
                <select
                  value={rotateAngle}
                  onChange={(e) => setRotateAngle(Number(e.target.value) as 90 | 180 | 270)}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]"
                >
                  <option value={90}>90° clockwise</option>
                  <option value={180}>180° flip</option>
                  <option value={270}>270° (90° counter-clockwise)</option>
                </select>
              </label>
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Pages (leave blank for all {pageCount} pages)</span>
                <input
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  placeholder="All pages"
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono"
                />
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-resize' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Target size</span>
                <select
                  value={targetSize}
                  onChange={(e) => setTargetSize(e.target.value as keyof typeof PAGE_SIZES)}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]"
                >
                  {Object.keys(PAGE_SIZES).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Orientation</span>
                <select
                  value={resizeOrient}
                  onChange={(e) => setResizeOrient(e.target.value as 'auto' | 'portrait' | 'landscape')}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]"
                >
                  <option value="auto">Match source page</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Margin (pt)</span>
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={resizeMargin}
                  onChange={(e) => setResizeMargin(Math.max(0, Number(e.target.value)))}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums"
                />
              </label>
            </div>
          )}

          {tool.workspace === 'pdf-duplicate' && pageCount > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Pages to duplicate (1–{pageCount})</span>
                <input
                  type="text"
                  value={duplicateRange}
                  onChange={(e) => setDuplicateRange(e.target.value)}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs text-[#92929E]">
                <span>Total copies of each selected page</span>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={duplicateCopies}
                  onChange={(e) => setDuplicateCopies(Math.max(2, Math.min(10, Number(e.target.value))))}
                  className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5] font-mono tabular-nums"
                />
              </label>
            </div>
          )}

          {/* Visual Thumbnail Grid for Organize / Reorder / Reverse / Rotate */}
          {needsThumbs && orgPages.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#92929E]">
                <span>
                  {thumbsLoading
                    ? 'Rendering page thumbnails...'
                    : `Showing ${orgPages.length} pages${pageCount > 48 ? ' (first 48 previewed)' : ''}`}
                </span>
                {tool.workspace === 'pdf-organize' && (
                  <button
                    type="button"
                    onClick={() => setOrgPages((prev) => [...prev].reverse())}
                    className="text-[#9B7BFF] hover:text-[#AD92FF] cursor-pointer"
                  >
                    Reverse order
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                {orgPages.map((p, idx) => (
                  <div
                    key={p.key}
                    className="rounded-md bg-[#0B0B0D] border border-[#292932] p-2 flex flex-col gap-2"
                  >
                    <div className="aspect-[3/4] rounded bg-[#191920] overflow-hidden flex items-center justify-center">
                      {p.thumb ? (
                        <img
                          src={p.thumb}
                          alt={`Page ${p.pageNumber}`}
                          style={{ transform: `rotate(${p.rotateBy}deg)` }}
                          className="w-full h-full object-contain transition-transform"
                        />
                      ) : (
                        <span className="text-xs font-mono text-[#6E6E7A]">P{p.pageNumber}</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#92929E]">
                      <span>#{idx + 1}</span>
                      <span>src {p.pageNumber}</span>
                    </div>
                    {(tool.workspace === 'pdf-organize' ||
                      tool.workspace === 'pdf-reorder' ||
                      tool.workspace === 'pdf-rotate') && (
                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#292932]">
                        <button
                          type="button"
                          onClick={() => moveOrgPage(idx, idx - 1)}
                          disabled={idx === 0}
                          className="p-1 text-[#92929E] hover:text-[#F4F4F5] disabled:opacity-25 cursor-pointer"
                          aria-label={`Move page ${idx + 1} left`}
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rotateOrgPage(p.key, 90)}
                          className="p-1 text-[#92929E] hover:text-[#F4F4F5] cursor-pointer"
                          aria-label={`Rotate page ${idx + 1}`}
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                        {tool.workspace === 'pdf-organize' && (
                          <>
                            <button
                              type="button"
                              onClick={() => duplicateOrgPage(idx)}
                              className="p-1 text-[#92929E] hover:text-[#F4F4F5] cursor-pointer"
                              aria-label={`Duplicate page ${idx + 1}`}
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteOrgPage(p.key)}
                              disabled={orgPages.length <= 1}
                              className="p-1 text-[#92929E] hover:text-[#F87171] disabled:opacity-25 cursor-pointer"
                              aria-label={`Delete page ${idx + 1}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => moveOrgPage(idx, idx + 1)}
                          disabled={idx === orgPages.length - 1}
                          className="p-1 text-[#92929E] hover:text-[#F4F4F5] disabled:opacity-25 cursor-pointer"
                          aria-label={`Move page ${idx + 1} right`}
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center gap-4 flex-wrap pt-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleProcess()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {processing ? statusText || 'Processing...' : `Process ${tool.name}`}
            </button>
            {processing && (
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
          nextActions={
            output.mime === 'application/pdf'
              ? [
                  { label: 'Compress PDF', toolId: 'compress-pdf' },
                  { label: 'Add Page Numbers', toolId: 'add-page-numbers' },
                  { label: 'Inspect PDF', toolId: 'pdf-metadata-viewer' },
                ]
              : undefined
          }
        />
      )}
    </div>
  );
}
