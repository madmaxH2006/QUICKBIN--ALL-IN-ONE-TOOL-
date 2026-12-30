import { useEffect, useRef, useState } from 'react';
import { Eraser, Upload } from 'lucide-react';

interface SignaturePadProps {
  onSignatureChange: (blob: Blob | null, mime: string) => void;
}

export function SignaturePad({ onSignatureChange }: SignaturePadProps) {
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');
  const [color, setColor] = useState('#111827');
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [hasStroke, setHasStroke] = useState(false);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (uploadedPreview) URL.revokeObjectURL(uploadedPreview);
    };
  }, [uploadedPreview]);

  const exportCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) onSignatureChange(blob, 'image/png');
    }, 'image/png');
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = getPos(e);
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasStroke(true);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    exportCanvas();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    onSignatureChange(null, 'image/png');
  };

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    if (uploadedPreview) URL.revokeObjectURL(uploadedPreview);
    const url = URL.createObjectURL(file);
    setUploadedPreview(url);
    const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    if (mime === 'image/png' || mime === 'image/jpeg') {
      onSignatureChange(file, mime);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      c.toBlob((blob) => onSignatureChange(blob, 'image/png'), 'image/png');
    };
    img.src = url;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1 p-1 rounded-md bg-[#0B0B0D] border border-[#292932] w-fit">
        <button
          type="button"
          onClick={() => setMode('draw')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
            mode === 'draw' ? 'bg-[#191920] text-[#F4F4F5]' : 'text-[#92929E] hover:text-[#F4F4F5]'
          }`}
        >
          Draw signature
        </button>
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
            mode === 'upload' ? 'bg-[#191920] text-[#F4F4F5]' : 'text-[#92929E] hover:text-[#F4F4F5]'
          }`}
        >
          Upload image
        </button>
      </div>

      {mode === 'draw' ? (
        <div className="space-y-2">
          <div className="relative rounded-md border border-[#393946] bg-white overflow-hidden">
            <canvas
              ref={canvasRef}
              width={640}
              height={180}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-36 touch-none cursor-crosshair block"
            />
            {!hasStroke && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-zinc-400">
                Sign here with mouse, trackpad, or touch
              </span>
            )}
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3 text-xs text-[#92929E]">
              <label className="flex items-center gap-1.5">
                Ink
                <select
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="bg-[#0B0B0D] border border-[#292932] rounded px-2 py-1 text-xs text-[#F4F4F5]"
                >
                  <option value="#111827">Black</option>
                  <option value="#1D4ED8">Blue</option>
                  <option value="#374151">Charcoal</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                Width
                <input
                  type="range"
                  min={1.5}
                  max={5}
                  step={0.5}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="w-20 accent-[#9B7BFF]"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex items-center gap-1.5 text-xs text-[#92929E] hover:text-[#F4F4F5] cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[#393946] bg-[#0B0B0D] px-4 py-6 text-center cursor-pointer hover:border-[#9B7BFF]/70">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
          {uploadedPreview ? (
            <img src={uploadedPreview} alt="Signature preview" className="max-h-24 object-contain bg-white rounded p-2" />
          ) : (
            <>
              <Upload className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
              <span className="text-xs text-[#F4F4F5]">Upload PNG or JPG signature</span>
            </>
          )}
        </label>
      )}
    </div>
  );
}
