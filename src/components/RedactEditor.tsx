import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { closePdfJsDocument, openPdfJsDocument, renderPageToCanvas, type RedactionBox } from '../lib/pdfRender';

interface RedactEditorProps {
  file: File;
  boxes: RedactionBox[];
  onBoxesChange: (next: RedactionBox[]) => void;
}

export function RedactEditor({ file, boxes, onBoxesChange }: RedactEditorProps) {
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const pdf = await openPdfJsDocument(file);
        if (!active) {
          await closePdfJsDocument(pdf);
          return;
        }
        setNumPages(pdf.numPages);
        const clamped = Math.min(pageNumber, pdf.numPages);
        const canvas = await renderPageToCanvas(pdf, clamped, 1.4);
        await closePdfJsDocument(pdf);
        if (active) {
          setImgUrl(canvas.toDataURL('image/png'));
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [file, pageNumber]);

  const toPct = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    stageRef.current.setPointerCapture(e.pointerId);
    const p = toPct(e);
    setDraft({ startX: p.x, startY: p.y, curX: p.x, curY: p.y });
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return;
    const p = toPct(e);
    setDraft((prev) => (prev ? { ...prev, curX: p.x, curY: p.y } : null));
  };

  const handleUp = () => {
    if (!draft) return;
    const xPct = Math.min(draft.startX, draft.curX);
    const yPct = Math.min(draft.startY, draft.curY);
    const wPct = Math.abs(draft.curX - draft.startX);
    const hPct = Math.abs(draft.curY - draft.startY);
    if (wPct > 1 && hPct > 0.8) {
      onBoxesChange([...boxes, { pageNumber, xPct, yPct, wPct, hPct }]);
    }
    setDraft(null);
  };

  const pageBoxes = boxes
    .map((b, globalIdx) => ({ ...b, globalIdx }))
    .filter((b) => b.pageNumber === pageNumber);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-[#92929E]">
          Click and drag directly over text or areas to permanently redact.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded border border-[#292932] bg-[#131318] text-[#F4F4F5] disabled:opacity-30 cursor-pointer"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono tabular-nums text-[#F4F4F5]">
            Page {pageNumber} / {numPages}
          </span>
          <button
            type="button"
            disabled={pageNumber >= numPages}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            className="p-1.5 rounded border border-[#292932] bg-[#131318] text-[#F4F4F5] disabled:opacity-30 cursor-pointer"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-[#292932] bg-[#0B0B0D] p-3 flex justify-center overflow-auto">
        {loading ? (
          <div className="py-20 text-xs text-[#92929E]">Rendering page preview...</div>
        ) : imgUrl ? (
          <div
            ref={stageRef}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            className="relative select-none touch-none cursor-crosshair max-w-full"
          >
            <img
              src={imgUrl}
              alt={`PDF page ${pageNumber}`}
              draggable={false}
              className="block max-h-[600px] w-auto rounded-sm"
            />
            {pageBoxes.map((b) => (
              <div
                key={b.globalIdx}
                style={{
                  left: `${b.xPct}%`,
                  top: `${b.yPct}%`,
                  width: `${b.wPct}%`,
                  height: `${b.hPct}%`,
                }}
                className="absolute bg-black border border-[#F4D35E]/70 group"
              >
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onBoxesChange(boxes.filter((_, idx) => idx !== b.globalIdx))}
                  className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#191920] border border-[#393946] text-[#F4F4F5] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                  aria-label="Remove redaction area"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
            {draft && (
              <div
                style={{
                  left: `${Math.min(draft.startX, draft.curX)}%`,
                  top: `${Math.min(draft.startY, draft.curY)}%`,
                  width: `${Math.abs(draft.curX - draft.startX)}%`,
                  height: `${Math.abs(draft.curY - draft.startY)}%`,
                }}
                className="absolute bg-black/75 border border-dashed border-[#F4D35E] pointer-events-none"
              />
            )}
          </div>
        ) : (
          <div className="py-12 text-xs text-[#F87171]">Could not preview this page.</div>
        )}
      </div>

      {boxes.length > 0 && (
        <div className="flex items-center justify-between text-xs text-[#92929E]">
          <span className="font-mono tabular-nums">
            {boxes.length} redaction {boxes.length === 1 ? 'area' : 'areas'} marked across document
          </span>
          <button
            type="button"
            onClick={() => onBoxesChange([])}
            className="text-[#92929E] hover:text-[#F4F4F5] cursor-pointer"
          >
            Clear all marks
          </button>
        </div>
      )}
    </div>
  );
}
