import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { sanitizeFilename, stripExtension } from './fileUtils';
import { clearMetadataFields } from './pdfEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfInspectionDetails {
  fonts: string[];
  hasEncryptedFlag: boolean;
  isLinearized: boolean;
  hasAcroForm: boolean;
  hasOutline: boolean;
}

const loadingTasks = new WeakMap<pdfjsLib.PDFDocumentProxy, pdfjsLib.PDFDocumentLoadingTask>();

export async function openPdfJsDocument(file: File): Promise<pdfjsLib.PDFDocumentProxy> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const task = pdfjsLib.getDocument({ data: bytes });
  const pdf = await task.promise;
  loadingTasks.set(pdf, task);
  return pdf;
}

export async function closePdfJsDocument(pdf: pdfjsLib.PDFDocumentProxy): Promise<void> {
  const task = loadingTasks.get(pdf);
  loadingTasks.delete(pdf);
  try {
    await pdf.cleanup();
  } catch {
    // Ignore cleanup errors on already-closed documents
  }
  if (task) {
    try {
      await task.destroy();
    } catch {
      // Ignore destroy errors
    }
  }
}

export async function renderPageToCanvas(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale: number
): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D canvas context.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return canvas;
}

export async function renderPdfThumbnails(
  file: File,
  options: { maxPages?: number; scale?: number; onProgress?: (pct: number) => void } = {}
): Promise<Array<{ pageNumber: number; dataUrl: string; width: number; height: number }>> {
  const pdf = await openPdfJsDocument(file);
  const total = Math.min(pdf.numPages, options.maxPages ?? 60);
  const scale = options.scale ?? 0.35;
  const results: Array<{ pageNumber: number; dataUrl: string; width: number; height: number }> = [];

  for (let i = 1; i <= total; i++) {
    const canvas = await renderPageToCanvas(pdf, i, scale);
    results.push({
      pageNumber: i,
      dataUrl: canvas.toDataURL('image/jpeg', 0.72),
      width: canvas.width,
      height: canvas.height,
    });
    options.onProgress?.(Math.round((i / total) * 100));
  }
  await closePdfJsDocument(pdf);
  return results;
}

export async function pdfPagesToImages(
  file: File,
  options: {
    pageIndices: number[];
    format: 'image/jpeg' | 'image/png' | 'image/webp';
    scale: number;
    quality: number;
    onProgress?: (pct: number, label: string) => void;
    signal?: AbortSignal;
  }
): Promise<{ singleBlob?: Blob; singleName?: string; zipBlob: Blob; count: number; previews: string[] }> {
  const pdf = await openPdfJsDocument(file);
  const zip = new JSZip();
  const baseName = stripExtension(sanitizeFilename(file.name, 'page'));
  const ext = options.format === 'image/png' ? 'png' : options.format === 'image/webp' ? 'webp' : 'jpg';
  const previews: string[] = [];
  let singleBlob: Blob | undefined;
  let singleName: string | undefined;

  for (let i = 0; i < options.pageIndices.length; i++) {
    if (options.signal?.aborted) {
      await closePdfJsDocument(pdf);
      throw new Error('Operation cancelled.');
    }
    const pageNum = options.pageIndices[i] + 1;
    options.onProgress?.(
      Math.round((i / options.pageIndices.length) * 90),
      `Rendering page ${pageNum}...`
    );
    const canvas = await renderPageToCanvas(pdf, pageNum, options.scale);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to export page ${pageNum}.`))),
        options.format,
        options.quality
      );
    });
    const outName = `${baseName}_page-${pageNum}.${ext}`;
    zip.file(outName, blob);
    if (i === 0) {
      singleBlob = blob;
      singleName = outName;
    }
    if (previews.length < 4) {
      previews.push(canvas.toDataURL('image/jpeg', 0.6));
    }
  }

  await closePdfJsDocument(pdf);
  options.onProgress?.(95, 'Packaging archive...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  options.onProgress?.(100, 'Done');
  return { singleBlob, singleName, zipBlob, count: options.pageIndices.length, previews };
}

/**
 * Compresses PDFs by rasterizing pages at tuned DPI/JPEG quality and re-embedding cleanly.
 * Note: Flattens text; UI explicitly explains this trade-off.
 */
export async function compressPdfRaster(
  file: File,
  options: {
    scale: number;
    quality: number;
    onProgress?: (pct: number, label: string) => void;
    signal?: AbortSignal;
  }
): Promise<Blob> {
  const pdf = await openPdfJsDocument(file);
  const out = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    if (options.signal?.aborted) {
      await closePdfJsDocument(pdf);
      throw new Error('Operation cancelled.');
    }
    options.onProgress?.(
      Math.round(((i - 1) / pdf.numPages) * 90),
      `Compressing page ${i} of ${pdf.numPages}...`
    );
    const srcPage = await pdf.getPage(i);
    const origViewport = srcPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdf, i, options.scale);
    const jpgBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed compressing page ${i}.`))),
        'image/jpeg',
        options.quality
      );
    });
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const img = await out.embedJpg(jpgBytes);
    const page = out.addPage([origViewport.width, origViewport.height]);
    page.drawImage(img, { x: 0, y: 0, width: origViewport.width, height: origViewport.height });
  }

  await closePdfJsDocument(pdf);
  options.onProgress?.(96, 'Writing compressed PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  options.onProgress?.(100, 'Done');
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
}

export interface RedactionBox {
  pageNumber: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

/**
 * Genuine destructive redaction:
 * 1. Renders every page at high resolution onto a canvas.
 * 2. Paints opaque black rectangles permanently over target pixels.
 * 3. Rebuilds a brand-new PDF containing ONLY flattened raster images (no underlying text layer or vector streams).
 * 4. Clears all document metadata fields.
 */
export async function redactPdfDestructive(
  file: File,
  boxes: RedactionBox[],
  options: { scale?: number; onProgress?: (pct: number, label: string) => void } = {}
): Promise<Blob> {
  const pdf = await openPdfJsDocument(file);
  const out = await PDFDocument.create();
  clearMetadataFields(out);
  const scale = options.scale ?? 2.0;

  for (let i = 1; i <= pdf.numPages; i++) {
    options.onProgress?.(
      Math.round(((i - 1) / pdf.numPages) * 90),
      `Flattening & redacting page ${i} of ${pdf.numPages}...`
    );
    const srcPage = await pdf.getPage(i);
    const origViewport = srcPage.getViewport({ scale: 1 });
    const canvas = await renderPageToCanvas(pdf, i, scale);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pageBoxes = boxes.filter((b) => b.pageNumber === i);
      ctx.fillStyle = '#000000';
      for (const box of pageBoxes) {
        ctx.fillRect(
          Math.floor((box.xPct / 100) * canvas.width),
          Math.floor((box.yPct / 100) * canvas.height),
          Math.ceil((box.wPct / 100) * canvas.width),
          Math.ceil((box.hPct / 100) * canvas.height)
        );
      }
    }

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed encoding redacted page ${i}.`))),
        'image/png'
      );
    });
    const img = await out.embedPng(new Uint8Array(await pngBlob.arrayBuffer()));
    const newPage = out.addPage([origViewport.width, origViewport.height]);
    newPage.drawImage(img, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  await closePdfJsDocument(pdf);
  options.onProgress?.(96, 'Rebuilding clean PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  options.onProgress?.(100, 'Done');
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
}

export async function extractTextFromPdf(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ pages: Array<{ pageNumber: number; text: string }>; fullText: string }> {
  const pdf = await openPdfJsDocument(file);
  const pages: Array<{ pageNumber: number; text: string }> = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && item.str ? ' ' : '') + item.str;
      }
      if (item.hasEOL) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = '';
        lastY = null;
      } else {
        lastY = y;
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    pages.push({ pageNumber: i, text: lines.join('\n') });
    onProgress?.(Math.round((i / pdf.numPages) * 100));
  }

  await closePdfJsDocument(pdf);
  const fullText = pages
    .map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n');
  return { pages, fullText };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSafeHtmlFromPdfPages(
  title: string,
  pages: Array<{ pageNumber: number; text: string }>
): string {
  const sections = pages
    .map((p) => {
      const paras = p.text
        .split('\n')
        .filter((l) => l.trim().length > 0)
        .map((line) => `    <p>${escapeHtml(line)}</p>`)
        .join('\n');
      return `  <section data-page="${p.pageNumber}">\n    <h2>Page ${p.pageNumber}</h2>\n${paras || '    <p><em>(No selectable text detected)</em></p>'}\n  </section>`;
    })
    .join('\n\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 780px; margin: 2rem auto; padding: 0 1.25rem; line-height: 1.6; color: #18181b; }
    section { margin-bottom: 2rem; padding-bottom: 1.5rem; border-bottom: 1px solid #e4e4e7; }
    h2 { font-size: 0.9rem; letter-spacing: 0.04em; text-transform: uppercase; color: #52525b; }
    p { margin: 0.45rem 0; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
${sections}
</body>
</html>`;
}

export async function inspectPdfStructure(file: File): Promise<PdfInspectionDetails> {
  const raw = new Uint8Array(await file.arrayBuffer());
  const latin = new TextDecoder('latin1').decode(raw);

  // Detect BaseFont references in PDF stream dictionary text
  const fontSet = new Set<string>();
  const fontRegex = /\/BaseFont\s*\/([A-Za-z0-9+\-_.,]+)/g;
  let match: RegExpExecArray | null;
  while ((match = fontRegex.exec(latin)) !== null && fontSet.size < 40) {
    fontSet.add(match[1].replace(/^[A-Z]{6}\+/, ''));
  }

  let hasOutline = false;
  try {
    const pdf = await openPdfJsDocument(file);
    const outline = await pdf.getOutline();
    hasOutline = Boolean(outline && outline.length > 0);
    await closePdfJsDocument(pdf);
  } catch {
    hasOutline = false;
  }

  return {
    fonts: Array.from(fontSet).sort(),
    hasEncryptedFlag: /\/Encrypt\b/.test(latin),
    isLinearized: /\/Linearized\b/.test(latin.slice(0, 2048)),
    hasAcroForm: /\/AcroForm\b/.test(latin),
    hasOutline,
  };
}

export type PdfLockStatus =
  | { status: 'unlocked'; pageCount: number }
  | { status: 'permission-only'; pageCount: number }
  | { status: 'password-required' }
  | { status: 'error'; message: string };

/**
 * Inspects whether a PDF is unencrypted, permission-only (opens with empty password),
 * or requires a user password to decrypt.
 */
export async function inspectPdfLockStatus(file: File): Promise<PdfLockStatus> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const headerSlice = new TextDecoder('latin1').decode(bytes);
  const hasEncryptFlag = /\/Encrypt\b/.test(headerSlice);

  let task: pdfjsLib.PDFDocumentLoadingTask | null = null;
  try {
    // Pass a copy because pdf.js transfers the underlying buffer to its worker
    task = pdfjsLib.getDocument({ data: bytes.slice(0) });
    const pdf = await task.promise;
    const pageCount = pdf.numPages;
    await pdf.cleanup();
    await task.destroy();
    if (hasEncryptFlag) {
      return { status: 'permission-only', pageCount };
    }
    return { status: 'unlocked', pageCount };
  } catch (err) {
    if (task) {
      try {
        await task.destroy();
      } catch {
        // Ignore teardown failures
      }
    }
    const name = err instanceof Error ? err.name : '';
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? (err as { code?: number }).code
        : undefined;
    if (name === 'PasswordException' || code === 1 || code === 2) {
      return { status: 'password-required' };
    }
    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Could not read this PDF file. It may be corrupted or unsupported.',
    };
  }
}

export interface UnlockPdfOptions {
  password?: string;
  scale: number;
  format: 'image/jpeg' | 'image/png';
  quality: number;
  onProgress?: (pct: number, label: string) => void;
}

/**
 * Decrypts a user-password or permission-locked PDF locally with pdfjs-dist
 * (supports RC4-40/128 and AES-128/256) and writes a brand-new unencrypted PDF.
 */
export async function unlockPdfWithPassword(
  file: File,
  options: UnlockPdfOptions
): Promise<{ blob: Blob; pageCount: number }> {
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  options.onProgress?.(6, 'Verifying password & decrypting...');

  let task: pdfjsLib.PDFDocumentLoadingTask | null = null;
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;

  try {
    task = pdfjsLib.getDocument({
      data: rawBytes.slice(0),
      password: options.password ?? '',
    });
    pdf = await task.promise;
  } catch (err) {
    if (task) {
      try {
        await task.destroy();
      } catch {
        // Ignore teardown failures
      }
    }
    const name = err instanceof Error ? err.name : '';
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? (err as { code?: number }).code
        : undefined;
    if (name === 'PasswordException' || code === 1 || code === 2) {
      throw new Error(
        code === 2
          ? 'Incorrect password. Double-check capitalization and try again.'
          : 'A password is required to open this PDF.'
      );
    }
    throw new Error(
      err instanceof Error ? err.message : 'Unable to decrypt this PDF file.'
    );
  }

  try {
    const out = await PDFDocument.create();
    const total = pdf.numPages;

    for (let i = 1; i <= total; i++) {
      options.onProgress?.(
        10 + Math.round(((i - 1) / total) * 82),
        `Unlocking page ${i} of ${total}...`
      );
      const srcPage = await pdf.getPage(i);
      const origViewport = srcPage.getViewport({ scale: 1 });
      const canvas = await renderPageToCanvas(pdf, i, options.scale);

      const pageBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed encoding page ${i}.`))),
          options.format,
          options.format === 'image/jpeg' ? options.quality : undefined
        );
      });

      const pageBytes = new Uint8Array(await pageBlob.arrayBuffer());
      const img =
        options.format === 'image/png'
          ? await out.embedPng(pageBytes)
          : await out.embedJpg(pageBytes);

      const newPage = out.addPage([origViewport.width, origViewport.height]);
      newPage.drawImage(img, {
        x: 0,
        y: 0,
        width: origViewport.width,
        height: origViewport.height,
      });
    }

    options.onProgress?.(95, 'Saving unlocked PDF...');
    const saved = await out.save({ useObjectStreams: true });
    options.onProgress?.(100, 'Done');

    return {
      blob: new Blob(
        [saved.buffer.slice(saved.byteOffset, saved.byteOffset + saved.byteLength) as ArrayBuffer],
        { type: 'application/pdf' }
      ),
      pageCount: total,
    };
  } finally {
    try {
      await pdf.cleanup();
    } catch {
      // Ignore cleanup errors
    }
    try {
      await task.destroy();
    } catch {
      // Ignore destroy errors
    }
  }
}
