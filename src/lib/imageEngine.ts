import JSZip from 'jszip';
import { replaceExtension, sanitizeFilename, stripExtension } from './fileUtils';

export interface ImageTransformOptions {
  format: 'image/jpeg' | 'image/png' | 'image/webp';
  quality: number;
  maxWidth?: number;
  targetWidth?: number;
  targetHeight?: number;
  rotateDeg?: number;
  flipX?: boolean;
  flipY?: boolean;
  backgroundColor?: string;
  crop?: { x: number; y: number; width: number; height: number };
  watermark?: {
    text: string;
    fontSize: number;
    opacity: number;
    colorHex: string;
    position: 'bottom-right' | 'center' | 'tiled';
  };
}

export async function loadHtmlImage(file: File | Blob): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => {
        const name = file instanceof File ? file.name : 'image';
        reject(
          new Error(
            `Unable to decode "${name}". If it is HEIC/HEIF, your browser may not support HEIC decoding natively.`
          )
        );
      };
      el.src = url;
    });
    return { img, revoke: () => URL.revokeObjectURL(url) };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function getImageDimensions(
  file: File
): Promise<{ width: number; height: number; aspectRatio: string; megapixels: string }> {
  const { img, revoke } = await loadHtmlImage(file);
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const g = gcd(w, h) || 1;
    const rw = w / g;
    const rh = h / g;
    const aspectRatio = rw <= 32 && rh <= 32 ? `${rw}:${rh}` : `${(w / h).toFixed(2)}:1`;
    const megapixels = ((w * h) / 1_000_000).toFixed(2);
    return { width: w, height: h, aspectRatio, megapixels };
  } finally {
    revoke();
  }
}

export async function transformImage(
  file: File,
  options: ImageTransformOptions
): Promise<{ blob: Blob; filename: string; width: number; height: number }> {
  const { img, revoke } = await loadHtmlImage(file);
  try {
    const sx = options.crop ? Math.max(0, Math.round(options.crop.x)) : 0;
    const sy = options.crop ? Math.max(0, Math.round(options.crop.y)) : 0;
    const sw = options.crop
      ? Math.max(1, Math.min(img.naturalWidth - sx, Math.round(options.crop.width)))
      : img.naturalWidth;
    const sh = options.crop
      ? Math.max(1, Math.min(img.naturalHeight - sy, Math.round(options.crop.height)))
      : img.naturalHeight;

    let outW = options.targetWidth || sw;
    let outH = options.targetHeight || sh;
    if (options.maxWidth && outW > options.maxWidth) {
      const ratio = options.maxWidth / outW;
      outW = Math.round(outW * ratio);
      outH = Math.round(outH * ratio);
    }

    const rot = (((options.rotateDeg ?? 0) % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, swap ? outH : outW);
    canvas.height = Math.max(1, swap ? outW : outH);

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is not available in this browser.');

    if (options.format === 'image/jpeg' || options.backgroundColor) {
      ctx.fillStyle = options.backgroundColor || '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
    ctx.drawImage(img, sx, sy, sw, sh, -outW / 2, -outH / 2, outW, outH);
    ctx.restore();

    if (options.watermark && options.watermark.text.trim()) {
      const wm = options.watermark;
      ctx.save();
      ctx.globalAlpha = wm.opacity;
      ctx.fillStyle = wm.colorHex;
      ctx.font = `600 ${wm.fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'middle';

      if (wm.position === 'tiled') {
        const tw = ctx.measureText(wm.text).width;
        const stepX = Math.max(tw + 90, 180);
        const stepY = Math.max(wm.fontSize * 4, 140);
        for (let y = 40; y < canvas.height + 60; y += stepY) {
          for (let x = -40; x < canvas.width + 60; x += stepX) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate((-30 * Math.PI) / 180);
            ctx.fillText(wm.text, 0, 0);
            ctx.restore();
          }
        }
      } else if (wm.position === 'center') {
        ctx.textAlign = 'center';
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((-24 * Math.PI) / 180);
        ctx.fillText(wm.text, 0, 0);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(wm.text, canvas.width - 24, canvas.height - Math.max(24, wm.fontSize));
      }
      ctx.restore();
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode "${file.name}".`))),
        options.format,
        options.format === 'image/png' ? undefined : options.quality
      );
    });

    const ext =
      options.format === 'image/png'
        ? 'png'
        : options.format === 'image/webp'
        ? 'webp'
        : 'jpg';
    const filename = replaceExtension(sanitizeFilename(file.name, 'image'), ext);
    return { blob, filename, width: canvas.width, height: canvas.height };
  } finally {
    revoke();
  }
}

export async function batchTransformImagesToZip(
  files: File[],
  options: ImageTransformOptions,
  prefix: string,
  onProgress?: (pct: number, label: string) => void
): Promise<{ zipBlob: Blob; totalOriginal: number; totalProcessed: number }> {
  const zip = new JSZip();
  let totalOriginal = 0;
  let totalProcessed = 0;
  const cleanPrefix = prefix ? sanitizeFilename(prefix, '') : '';

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    totalOriginal += file.size;
    onProgress?.(Math.round((i / files.length) * 90), `Processing ${file.name}...`);
    const result = await transformImage(file, options);
    totalProcessed += result.blob.size;
    const ext = result.filename.split('.').pop() || 'jpg';
    const outName = cleanPrefix
      ? `${cleanPrefix}_${i + 1}_${stripExtension(sanitizeFilename(file.name))}.${ext}`
      : result.filename;
    zip.file(outName, result.blob);
  }

  onProgress?.(95, 'Creating ZIP...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Done');
  return { zipBlob, totalOriginal, totalProcessed };
}

export interface ImageMetadataSummary {
  width: number;
  height: number;
  aspectRatio: string;
  megapixels: string;
  hasExifSegment: boolean;
  hasGpsHint: boolean;
  exifStrings: string[];
  colorDepthHint: string;
}

/**
 * Parses JPEG APP1 EXIF marker bytes locally without external dependencies.
 */
export async function inspectImageMetadata(file: File): Promise<ImageMetadataSummary> {
  const dims = await getImageDimensions(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  let hasExifSegment = false;
  let hasGpsHint = false;
  const exifStrings: string[] = [];

  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const length = (bytes[offset + 2] << 8) + bytes[offset + 3];
      if (marker === 0xe1 && offset + 10 < bytes.length) {
        const sig = String.fromCharCode(...bytes.slice(offset + 4, offset + 10));
        if (sig.startsWith('Exif')) {
          hasExifSegment = true;
          const segment = bytes.slice(offset + 4, Math.min(bytes.length, offset + 2 + length));
          const ascii = new TextDecoder('latin1').decode(segment);
          if (/GPS|Latitude|Longitude/i.test(ascii) || segment.includes(0x88) && segment.includes(0x25)) {
            hasGpsHint = true;
          }
          const matches = ascii.match(/[A-Za-z0-9_.:/\- ]{5,48}/g) ?? [];
          for (const m of matches) {
            const trimmed = m.trim();
            if (
              trimmed.length >= 5 &&
              !/^Exif/.test(trimmed) &&
              !exifStrings.includes(trimmed) &&
              exifStrings.length < 18
            ) {
              exifStrings.push(trimmed);
            }
          }
        }
      }
      offset += 2 + length;
    }
  }

  return {
    ...dims,
    hasExifSegment,
    hasGpsHint,
    exifStrings,
    colorDepthHint: file.type === 'image/png' ? 'Lossless RGBA / RGB' : file.type === 'image/webp' ? 'WebP YUV/Alpha' : '8-bit per channel sRGB',
  };
}
