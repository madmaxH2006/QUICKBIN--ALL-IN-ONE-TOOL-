import type { FileKind, WorkspaceFile } from '../types';

const UNSAFE_CHARS = /[<>:"/\\|?*\x00-\x1F]/g;

/**
 * Strips path segments and unsafe filesystem characters from filenames.
 */
export function sanitizeFilename(name: string, fallback = 'file'): string {
  const base = name.split(/[/\\]/).pop() ?? fallback;
  const cleaned = base
    .replace(UNSAFE_CHARS, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 180) : fallback;
}

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

export function replaceExtension(filename: string, newExt: string): string {
  const cleanExt = newExt.replace(/^\./, '').toLowerCase();
  return `${stripExtension(sanitizeFilename(filename))}.${cleanExt}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(value >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function formatSavings(original: number, processed: number): string {
  if (original <= 0) return '0%';
  const pct = ((original - processed) / original) * 100;
  if (Math.abs(pct) < 0.1) return '0% change';
  return pct > 0 ? `${pct.toFixed(1)}% smaller` : `${Math.abs(pct).toFixed(1)}% larger`;
}

/**
 * Parses human-friendly page ranges like "1-3, 5, 8-10" into 0-based page indices.
 * Returns deduplicated indices preserving order unless sort is true.
 */
export function parsePageRanges(
  input: string,
  totalPages: number,
  options: { sort?: boolean; dedupe?: boolean } = {}
): { indices: number[]; error?: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { indices: [], error: 'Enter at least one page number or range (for example, 1-3, 5).' };
  }
  const parts = trimmed.split(/[,;\s]+/).filter(Boolean);
  const indices: number[] = [];
  const seen = new Set<number>();

  for (const part of parts) {
    const singleMatch = /^(\d+)$/.exec(part);
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);

    if (singleMatch) {
      const page = Number(singleMatch[1]);
      if (page < 1 || page > totalPages) {
        return { indices: [], error: `Page ${page} is out of range (document has ${totalPages} pages).` };
      }
      const zero = page - 1;
      if (!options.dedupe || !seen.has(zero)) {
        seen.add(zero);
        indices.push(zero);
      }
    } else if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        return {
          indices: [],
          error: `Range ${start}-${end} is out of bounds (document has ${totalPages} pages).`,
        };
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        const zero = p - 1;
        if (!options.dedupe || !seen.has(zero)) {
          seen.add(zero);
          indices.push(zero);
        }
      }
    } else {
      return { indices: [], error: `Invalid page syntax "${part}". Use numbers or ranges like 1-3, 5.` };
    }
  }

  if (options.sort) {
    indices.sort((a, b) => a - b);
  }
  return { indices };
}

/**
 * Inspects magic bytes (file signature) rather than trusting file extension alone.
 */
export async function detectFileSignature(
  file: File
): Promise<{ kind: FileKind; label: string }> {
  const ext = getExtension(file.name);
  const headSize = Math.min(file.size, 64);
  const buf = new Uint8Array(await file.slice(0, headSize).arrayBuffer());

  const ascii = (start: number, len: number) =>
    String.fromCharCode(...buf.slice(start, Math.min(start + len, buf.length)));

  // PDF: %PDF-
  if (buf.length >= 4 && ascii(0, 5) === '%PDF-') {
    return { kind: 'pdf', label: 'PDF signature verified' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { kind: 'image', label: 'PNG image' };
  }

  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { kind: 'image', label: 'JPEG image' };
  }

  // GIF: GIF87a / GIF89a
  if (buf.length >= 6 && (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a')) {
    return { kind: 'image', label: 'GIF image' };
  }

  // WebP: RIFF....WEBP
  if (buf.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    return { kind: 'image', label: 'WebP image' };
  }

  // BMP: BM
  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { kind: 'image', label: 'BMP image' };
  }

  // HEIC / HEIF: ....ftypheic / heix / hevc / mif1
  if (buf.length >= 12 && ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4).toLowerCase();
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'avif'].includes(brand)) {
      if (brand === 'avif') return { kind: 'image', label: 'AVIF image' };
      return { kind: 'heic', label: 'HEIC/HEIF image' };
    }
  }

  // ZIP / Office Open XML (DOCX, PPTX, XLSX)
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05)) {
    if (ext === 'docx') return { kind: 'docx', label: 'DOCX document (ZIP)' };
    if (ext === 'pptx') return { kind: 'pptx', label: 'PPTX presentation (ZIP)' };
    if (ext === 'xlsx') return { kind: 'xlsx', label: 'XLSX spreadsheet (ZIP)' };
    return { kind: 'zip', label: 'ZIP archive' };
  }

  // Plain text / SVG / CSV / JSON / Markdown fallback
  if (ext === 'svg' || file.type === 'image/svg+xml') {
    return { kind: 'image', label: 'SVG image' };
  }
  if (['txt', 'md', 'csv', 'json', 'log', 'html', 'htm', 'xml'].includes(ext) || file.type.startsWith('text/')) {
    return { kind: 'text', label: 'Text file' };
  }

  // Fallback by extension if signature was ambiguous
  if (ext === 'pdf') return { kind: 'pdf', label: 'PDF (extension only)' };
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(ext)) {
    return { kind: 'image', label: `${ext.toUpperCase()} (extension only)` };
  }
  if (['heic', 'heif'].includes(ext)) return { kind: 'heic', label: 'HEIC image' };

  return { kind: 'unknown', label: file.type || 'Unknown format' };
}

let idCounter = 0;

export async function createWorkspaceFile(file: File): Promise<WorkspaceFile> {
  const { kind, label } = await detectFileSignature(file);
  const sanitizedName = sanitizeFilename(file.name);
  const extension = getExtension(sanitizedName);
  const canPreviewImage = kind === 'image' && file.type !== 'image/svg+xml';
  const previewUrl = canPreviewImage ? URL.createObjectURL(file) : undefined;
  idCounter += 1;
  return {
    id: `qb-${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 7)}`,
    file,
    name: file.name,
    sanitizedName,
    extension,
    size: file.size,
    mime: file.type || 'application/octet-stream',
    detectedKind: kind,
    signatureLabel: label,
    previewUrl,
  };
}

export function revokeWorkspaceFiles(files: WorkspaceFile[]): void {
  for (const item of files) {
    if (item.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const safeName = sanitizeFilename(filename, 'download');
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function computeSha256Hex(file: File | Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatPointsAsInches(pt: number): string {
  return (pt / 72).toFixed(2);
}

export function formatPointsAsMm(pt: number): string {
  return ((pt / 72) * 25.4).toFixed(1);
}

/**
 * Formats large-file warnings clearly for browser memory safety.
 */
export function getLargeFileWarning(files: WorkspaceFile[], thresholdMb = 100): string | null {
  const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
  if (totalBytes > thresholdMb * 1024 * 1024) {
    return `Total file size is ${formatBytes(totalBytes)}. Browser-based processing keeps files in memory, so very large files may be slow or run out of RAM on mobile devices.`;
  }
  return null;
}

export function humanizeError(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message || '';
    if (/encrypted|password/i.test(msg)) {
      return 'This PDF is password-protected or encrypted. Remove the password first, then try again.';
    }
    if (/invalid pdf|no pdf header|bad xref|parse/i.test(msg)) {
      return 'This file could not be read as a valid PDF. It may be corrupted or renamed from another format.';
    }
    if (/out of memory|allocation/i.test(msg)) {
      return 'Your browser ran out of memory processing this file. Try smaller files, fewer pages, or a desktop browser.';
    }
    return msg;
  }
  return 'Something went wrong while processing your file. Please try again with a valid file.';
}
