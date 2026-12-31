import { useEffect, useState } from 'react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import {
  createPdfHandout,
  getHandoutGrid,
  getPdfPageCount,
  suggestPdfFilename,
} from '../lib/pdfEngine';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PdfHandoutToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

const SHEET_OPTIONS: Array<2 | 4 | 6 | 9> = [2, 4, 6, 9];

export function PdfHandoutTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: PdfHandoutToolProps) {
  const activeFile = files[0] ?? null;

  const [pagesPerSheet, setPagesPerSheet] = useState<2 | 4 | 6 | 9>(4);
  const [sheetSize, setSheetSize] = useState<'A4' | 'Letter'>('A4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [order, setOrder] = useState<'row' | 'column'>('row');
  const [marginPt, setMarginPt] = useState(24);
  const [gapPt, setGapPt] = useState(12);
  const [drawBorders, setDrawBorders] = useState(true);
  const [showSheetNumbers, setShowSheetNumbers] = useState(true);

  const [pageCount, setPageCount] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  useEffect(() => {
    setOutput(null);
    setError(null);
    if (!activeFile) {
      setPageCount(null);
      return;
    }
    let cancelled = false;
    getPdfPageCount(activeFile.file)
      .then((count) => {
        if (!cancelled) setPageCount(count);
      })
      .catch(() => {
        if (!cancelled) setPageCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const previewLandscape =
    orientation === 'landscape'
      ? true
      : orientation === 'portrait'
      ? false
      : pagesPerSheet === 2;
  const { cols, rows } = getHandoutGrid(pagesPerSheet, previewLandscape);
  const estimatedSheets = pageCount ? Math.ceil(pageCount / pagesPerSheet) : null;

  const handleBuild = async () => {
    if (!activeFile) return;
    setProcessing(true);
    setError(null);
    setOutput(null);
    setProgress(5);
    setProgressLabel('Preparing handout...');
    try {
      const result = await createPdfHandout(activeFile.file, {
        pagesPerSheet,
        sheetSize,
        orientation,
        marginPt,
        gapPt,
        drawBorders,
        order,
        showSheetNumbers,
        onProgress: (pct, label) => {
          setProgress(pct);
          setProgressLabel(label);
        },
      });
      setOutput({
        blob: result.blob,
        filename: suggestPdfFilename(activeFile.sanitizedName, `${pagesPerSheet}up_handout`),
        mime: 'application/pdf',
        size: result.blob.size,
        originalSize: activeFile.size,
        summary: `${result.sourcePageCount} pages → ${result.sheetCount} ${
          result.sheetCount === 1 ? 'sheet' : 'sheets'
        } (${result.cols}×${result.rows})`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build PDF handout.');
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
        label="Drop a PDF to arrange into printable handout sheets"
        hint="Vector text stays sharp · Runs completely in your browser"
      />

      {activeFile && !output && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Controls */}
          <div className="lg:col-span-7 rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
            <div>
              <span className="block text-xs font-medium text-[#92929E] mb-2">
                Pages per sheet
              </span>
              <div className="grid grid-cols-4 gap-2">
                {SHEET_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setPagesPerSheet(count)}
                    className={`h-10 rounded-md text-sm font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                      pagesPerSheet === count
                        ? 'bg-[#9B7BFF] text-[#0B0B0D] border-[#9B7BFF]'
                        : 'bg-[#191920] text-[#F4F4F5] border-[#292932] hover:border-[#393946]'
                    }`}
                  >
                    {count}-up
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">Sheet size</span>
                <select
                  value={sheetSize}
                  onChange={(e) => setSheetSize(e.target.value as 'A4' | 'Letter')}
                  className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="Letter">US Letter (8.5 × 11 in)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">Orientation</span>
                <select
                  value={orientation}
                  onChange={(e) =>
                    setOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')
                  }
                  className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                >
                  <option value="auto">Auto (best fit)</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs text-[#92929E]">Page order</span>
                <select
                  value={order}
                  onChange={(e) => setOrder(e.target.value as 'row' | 'column')}
                  className="w-full h-9 px-3 rounded-md bg-[#191920] border border-[#292932] text-sm text-[#F4F4F5] focus:outline-none focus:border-[#9B7BFF]"
                >
                  <option value="row">Across rows (1, 2 →)</option>
                  <option value="column">Down columns (1, 2 ↓)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#92929E]">Outer margin</span>
                  <span className="font-mono tabular-nums text-[#F4F4F5]">{marginPt} pt</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={2}
                  value={marginPt}
                  onChange={(e) => setMarginPt(Number(e.target.value))}
                  className="w-full accent-[#9B7BFF]"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#92929E]">Gap between pages</span>
                  <span className="font-mono tabular-nums text-[#F4F4F5]">{gapPt} pt</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={36}
                  step={2}
                  value={gapPt}
                  onChange={(e) => setGapPt(Number(e.target.value))}
                  className="w-full accent-[#9B7BFF]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={drawBorders}
                  onChange={(e) => setDrawBorders(e.target.checked)}
                  className="accent-[#9B7BFF]"
                />
                Thin frame around each page
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSheetNumbers}
                  onChange={(e) => setShowSheetNumbers(e.target.checked)}
                  className="accent-[#9B7BFF]"
                />
                Add sheet numbers at bottom
              </label>
            </div>

            {error && (
              <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/30 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={processing}
                onClick={() => void handleBuild()}
                className="h-10 px-6 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
              >
                {processing ? 'Building handout...' : 'Create handout PDF'}
              </button>
              {processing && (
                <div className="flex-1 min-w-[160px] space-y-1">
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
          </div>

          {/* Live layout preview */}
          <div className="lg:col-span-5 rounded-lg bg-[#131318] border border-[#292932] p-5 flex flex-col items-center justify-between gap-4">
            <div className="w-full flex items-center justify-between text-xs text-[#92929E]">
              <span>Sheet layout preview</span>
              <span className="font-mono tabular-nums text-[#F4F4F5]">
                {cols} × {rows} · {previewLandscape ? 'Landscape' : 'Portrait'}
              </span>
            </div>

            <div
              className={`w-full flex items-center justify-center py-2 ${
                previewLandscape ? 'max-w-[320px]' : 'max-w-[230px]'
              }`}
            >
              <div
                className="w-full bg-[#F4F4F5] rounded-sm shadow-lg flex flex-col justify-between p-3"
                style={{
                  aspectRatio: previewLandscape ? '297 / 210' : '210 / 297',
                }}
              >
                <div
                  className="grid flex-1"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                    gap: `${Math.max(2, Math.round(gapPt / 4))}px`,
                    padding: `${Math.round(marginPt / 8)}px`,
                  }}
                >
                  {Array.from({ length: cols * rows }).map((_, cellIdx) => {
                    const row = Math.floor(cellIdx / cols);
                    const col = cellIdx % cols;
                    const pageNum =
                      order === 'column' ? col * rows + row + 1 : row * cols + col + 1;
                    const hasPage = pageCount ? pageNum <= pageCount : true;
                    return (
                      <div
                        key={cellIdx}
                        className={`flex items-center justify-center font-mono tabular-nums text-[11px] font-semibold ${
                          drawBorders ? 'border border-[#92929E]' : 'border border-dashed border-[#CBD5E1]'
                        } ${hasPage ? 'bg-[#E5E7EB] text-[#18181B]' : 'bg-transparent text-[#A1A1AA]'}`}
                      >
                        {hasPage ? `p${pageNum}` : '—'}
                      </div>
                    );
                  })}
                </div>
                {showSheetNumbers && (
                  <p className="text-[9px] text-center text-[#6E6E7A] font-mono tabular-nums pt-1">
                    Sheet 1{estimatedSheets ? ` / ${estimatedSheets}` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="w-full text-xs text-[#92929E] flex items-center justify-between pt-2 border-t border-[#292932]">
              <span>
                {pageCount
                  ? `${pageCount} source ${pageCount === 1 ? 'page' : 'pages'}`
                  : 'Reading page count...'}
              </span>
              {estimatedSheets !== null && (
                <span className="font-mono tabular-nums text-[#B8F36B]">
                  ≈ {estimatedSheets} printable {estimatedSheets === 1 ? 'sheet' : 'sheets'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {output && (
        <ResultPanel
          output={output}
          onReset={() => setOutput(null)}
          nextActions={[
            { label: 'Compress PDF', toolId: 'compress-pdf' },
            { label: 'Add Page Numbers', toolId: 'add-page-numbers' },
          ]}
          onHandoff={onHandoff}
        />
      )}
    </div>
  );
}
