import { useEffect, useState } from 'react';
import { getImageDimensions } from '../lib/imageEngine';

export interface CropRectPx {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface CropEditorProps {
  file: File;
  previewUrl: string;
  onCropChange: (rect: CropRectPx) => void;
}

const PRESETS: Array<{ label: string; ratio: number | null }> = [
  { label: 'Free', ratio: null },
  { label: '1:1', ratio: 1 },
  { label: '4:3', ratio: 4 / 3 },
  { label: '16:9', ratio: 16 / 9 },
  { label: 'A4', ratio: 210 / 297 },
];

export function CropEditor({ file, previewUrl, onCropChange }: CropEditorProps) {
  const [nat, setNat] = useState({ width: 0, height: 0 });
  const [pct, setPct] = useState({ x: 10, y: 10, w: 80, h: 80 });
  const [activePreset, setActivePreset] = useState<string>('Free');

  useEffect(() => {
    void getImageDimensions(file).then((d) => {
      setNat({ width: d.width, height: d.height });
      onCropChange({
        x: Math.round(d.width * 0.1),
        y: Math.round(d.height * 0.1),
        width: Math.round(d.width * 0.8),
        height: Math.round(d.height * 0.8),
      });
    });
  }, [file]);

  const emit = (nextPct: typeof pct, dims = nat) => {
    setPct(nextPct);
    if (dims.width > 0 && dims.height > 0) {
      onCropChange({
        x: Math.round((nextPct.x / 100) * dims.width),
        y: Math.round((nextPct.y / 100) * dims.height),
        width: Math.max(1, Math.round((nextPct.w / 100) * dims.width)),
        height: Math.max(1, Math.round((nextPct.h / 100) * dims.height)),
      });
    }
  };

  const applyPreset = (label: string, ratio: number | null) => {
    setActivePreset(label);
    if (!ratio || nat.width === 0 || nat.height === 0) return;
    let targetW = nat.width * 0.8;
    let targetH = targetW / ratio;
    if (targetH > nat.height * 0.85) {
      targetH = nat.height * 0.85;
      targetW = targetH * ratio;
    }
    const wPct = Math.min(100, (targetW / nat.width) * 100);
    const hPct = Math.min(100, (targetH / nat.height) * 100);
    emit({ x: (100 - wPct) / 2, y: (100 - hPct) / 2, w: wPct, h: hPct });
  };

  const outW = Math.round((pct.w / 100) * nat.width);
  const outH = Math.round((pct.h / 100) * nat.height);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-1 rounded-md bg-[#0B0B0D] border border-[#292932]">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.label, p.ratio)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                activePreset === p.label
                  ? 'bg-[#191920] text-[#F4F4F5]'
                  : 'text-[#92929E] hover:text-[#F4F4F5]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {nat.width > 0 && (
          <span className="text-xs font-mono tabular-nums text-[#92929E]">
            Crop: {outW} × {outH} px
          </span>
        )}
      </div>

      <div className="rounded-lg border border-[#292932] bg-[#0B0B0D] p-3 flex justify-center">
        <div className="relative inline-block max-w-full overflow-hidden">
          <img src={previewUrl} alt="Crop preview" className="block max-h-[420px] w-auto opacity-45" />
          <div
            style={{
              left: `${pct.x}%`,
              top: `${pct.y}%`,
              width: `${pct.w}%`,
              height: `${pct.h}%`,
            }}
            className="absolute border-2 border-[#9B7BFF] overflow-hidden shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
          >
            <img
              src={previewUrl}
              alt=""
              style={{
                width: `${(100 / Math.max(1, pct.w)) * 100}%`,
                height: `${(100 / Math.max(1, pct.h)) * 100}%`,
                maxWidth: 'none',
                transform: `translate(-${(pct.x / 100) * (100 / Math.max(1, pct.w)) * 100}%, -${(pct.y / 100) * (100 / Math.max(1, pct.h)) * 100}%)`,
              }}
              className="block"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-[#92929E]">
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Left</span>
            <span>{Math.round(pct.x)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, 95 - pct.w)}
            value={pct.x}
            onChange={(e) => emit({ ...pct, x: Number(e.target.value) })}
            className="w-full accent-[#9B7BFF]"
          />
        </label>
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Top</span>
            <span>{Math.round(pct.y)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, 95 - pct.h)}
            value={pct.y}
            onChange={(e) => emit({ ...pct, y: Number(e.target.value) })}
            className="w-full accent-[#9B7BFF]"
          />
        </label>
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Width</span>
            <span>{Math.round(pct.w)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100 - pct.x}
            value={pct.w}
            onChange={(e) => {
              setActivePreset('Free');
              emit({ ...pct, w: Number(e.target.value) });
            }}
            className="w-full accent-[#9B7BFF]"
          />
        </label>
        <label className="space-y-1.5">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Height</span>
            <span>{Math.round(pct.h)}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={100 - pct.y}
            value={pct.h}
            onChange={(e) => {
              setActivePreset('Free');
              emit({ ...pct, h: Number(e.target.value) });
            }}
            className="w-full accent-[#9B7BFF]"
          />
        </label>
      </div>
    </div>
  );
}
