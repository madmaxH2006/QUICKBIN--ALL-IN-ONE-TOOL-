import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib';
import JSZip from 'jszip';
import { replaceExtension, sanitizeFilename, stripExtension } from './fileUtils';

export const PAGE_SIZES: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
  Legal: [612, 1008],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
};

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return rgb(0.1, 0.1, 0.1);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

/**
 * Strips characters unsupported by WinAnsi (StandardFonts) to avoid encoding crashes.
 */
export function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r]/g, '');
}

export async function loadPdfDocument(file: File | Uint8Array): Promise<PDFDocument> {
  const bytes = file instanceof Uint8Array ? file : new Uint8Array(await file.arrayBuffer());
  return PDFDocument.load(bytes, { updateMetadata: false });
}

export async function getPdfPageCount(file: File): Promise<number> {
  const doc = await loadPdfDocument(file);
  return doc.getPageCount();
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string;
  modificationDate: string;
  pageCount: number;
  pdfVersion: string;
  pageDimensions: Array<{ page: number; width: number; height: number; rotation: number }>;
}

export function detectPdfHeaderVersion(bytes: Uint8Array): string {
  const header = new TextDecoder('latin1').decode(bytes.slice(0, 16));
  const match = /%PDF-(\d+\.\d+)/.exec(header);
  return match ? match[1] : 'Unknown';
}

export async function readPdfMetadata(file: File): Promise<PdfMetadataInfo> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdfVersion = detectPdfHeaderVersion(bytes);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages();
  const safeDate = (fn: () => Date | undefined) => {
    try {
      const d = fn();
      return d && !Number.isNaN(d.getTime()) ? d.toISOString() : '';
    } catch {
      return '';
    }
  };
  return {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    keywords: doc.getKeywords() ?? '',
    creator: doc.getCreator() ?? '',
    producer: doc.getProducer() ?? '',
    creationDate: safeDate(() => doc.getCreationDate()),
    modificationDate: safeDate(() => doc.getModificationDate()),
    pageCount: pages.length,
    pdfVersion,
    pageDimensions: pages.map((p, idx) => {
      const { width, height } = p.getSize();
      return {
        page: idx + 1,
        width: Math.round(width * 10) / 10,
        height: Math.round(height * 10) / 10,
        rotation: p.getRotation().angle,
      };
    }),
  };
}

export function clearMetadataFields(doc: PDFDocument): void {
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('');
}

async function embedImageFileOnPdf(doc: PDFDocument, file: File): Promise<PDFImage> {
  const mime = file.type.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (mime === 'image/png' || file.name.toLowerCase().endsWith('.png')) {
    return doc.embedPng(bytes);
  }
  if (mime === 'image/jpeg' || mime === 'image/jpg' || /\.jpe?g$/i.test(file.name)) {
    return doc.embedJpg(bytes);
  }
  // Convert WebP/BMP/GIF/HEIC via browser canvas into JPEG/PNG
  const blobUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Your browser cannot decode "${file.name}". Try converting it to JPG or PNG first.`));
      el.src = blobUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode "${file.name}".`))),
        'image/jpeg',
        0.92
      );
    });
    return doc.embedJpg(new Uint8Array(await pngBlob.arrayBuffer()));
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

function toBlob(bytes: Uint8Array, mime = 'application/pdf'): Blob {
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mime,
  });
}

/**
 * Merges multiple PDFs and/or images into a single ordered PDF.
 */
export async function mergeFilesToPdf(
  files: File[],
  options: {
    pageSize?: 'auto' | 'A4' | 'Letter';
    addPageNumbers?: boolean;
    onProgress?: (pct: number, label: string) => void;
    signal?: AbortSignal;
  } = {}
): Promise<Blob> {
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    if (options.signal?.aborted) throw new Error('Operation cancelled.');
    const f = files[i];
    options.onProgress?.(Math.round((i / files.length) * 85), `Adding ${f.name}...`);

    const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      const src = await loadPdfDocument(f);
      const copied = await out.copyPages(src, src.getPageIndices());
      copied.forEach((p) => out.addPage(p));
    } else {
      const img = await embedImageFileOnPdf(out, f);
      const target =
        options.pageSize && options.pageSize !== 'auto'
          ? PAGE_SIZES[options.pageSize]
          : null;
      if (target) {
        const isLandscape = img.width > img.height;
        const [pw, ph] = isLandscape ? [target[1], target[0]] : target;
        const page = out.addPage([pw, ph]);
        const margin = 24;
        const scale = Math.min((pw - margin * 2) / img.width, (ph - margin * 2) / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      } else {
        const page = out.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      }
    }
  }

  if (options.addPageNumbers && out.getPageCount() > 0) {
    const font = await out.embedFont(StandardFonts.Helvetica);
    const total = out.getPageCount();
    out.getPages().forEach((page, idx) => {
      const { width } = page.getSize();
      const label = `${idx + 1} / ${total}`;
      const size = 9;
      const tw = font.widthOfTextAtSize(label, size);
      page.drawText(label, {
        x: (width - tw) / 2,
        y: 18,
        size,
        font,
        color: rgb(0.35, 0.35, 0.38),
      });
    });
  }

  options.onProgress?.(95, 'Saving PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  options.onProgress?.(100, 'Done');
  return toBlob(bytes);
}

/**
 * Converts images into a PDF with configurable page size, orientation, margin, and fit mode.
 */
export async function imagesToPdf(
  files: File[],
  options: {
    pageSize: 'auto' | 'A4' | 'Letter' | 'Legal';
    orientation: 'auto' | 'portrait' | 'landscape';
    marginPt: number;
    onProgress?: (pct: number, label: string) => void;
    signal?: AbortSignal;
  }
): Promise<Blob> {
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    if (options.signal?.aborted) throw new Error('Operation cancelled.');
    const file = files[i];
    options.onProgress?.(Math.round((i / files.length) * 90), `Embedding ${file.name}...`);
    const img = await embedImageFileOnPdf(out, file);

    if (options.pageSize === 'auto') {
      const m = options.marginPt;
      const page = out.addPage([img.width + m * 2, img.height + m * 2]);
      page.drawImage(img, { x: m, y: m, width: img.width, height: img.height });
    } else {
      const base = PAGE_SIZES[options.pageSize];
      const landscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && img.width > img.height);
      const [pw, ph] = landscape ? [base[1], base[0]] : base;
      const page = out.addPage([pw, ph]);
      const m = Math.min(options.marginPt, Math.min(pw, ph) / 3);
      const availW = pw - m * 2;
      const availH = ph - m * 2;
      const scale = Math.min(availW / img.width, availH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      page.drawImage(img, {
        x: (pw - drawW) / 2,
        y: (ph - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }
  options.onProgress?.(98, 'Finalizing PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  options.onProgress?.(100, 'Done');
  return toBlob(bytes);
}

/**
 * Splits a PDF into chunks of `everyN` pages or custom 0-based index groups, zipped together.
 */
export async function splitPdfToZip(
  file: File,
  groups: number[][],
  onProgress?: (pct: number, label: string) => void
): Promise<Blob> {
  const src = await loadPdfDocument(file);
  const zip = new JSZip();
  const baseName = stripExtension(sanitizeFilename(file.name, 'document'));

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    if (group.length === 0) continue;
    onProgress?.(Math.round((i / groups.length) * 85), `Creating part ${i + 1} of ${groups.length}...`);
    const part = await PDFDocument.create();
    const pages = await part.copyPages(src, group);
    pages.forEach((p) => part.addPage(p));
    const bytes = await part.save({ useObjectStreams: true });
    const first = group[0] + 1;
    const last = group[group.length - 1] + 1;
    const suffix = first === last ? `p${first}` : `p${first}-${last}`;
    zip.file(`${baseName}_${suffix}.pdf`, bytes);
  }

  onProgress?.(95, 'Packaging ZIP...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Done');
  return zipBlob;
}

/**
 * Builds a new PDF from an ordered list of page operations (source index + relative rotation).
 */
export async function organizePdfPages(
  file: File,
  plan: Array<{ sourceIndex: number; rotateBy: number }>,
  onProgress?: (pct: number, label: string) => void
): Promise<Blob> {
  if (plan.length === 0) throw new Error('At least one page must remain in the document.');
  onProgress?.(20, 'Reading PDF...');
  const src = await loadPdfDocument(file);
  const out = await PDFDocument.create();

  for (let i = 0; i < plan.length; i++) {
    const item = plan[i];
    onProgress?.(20 + Math.round((i / plan.length) * 70), `Assembling page ${i + 1}...`);
    const [copied] = await out.copyPages(src, [item.sourceIndex]);
    if (item.rotateBy !== 0) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees(((current + item.rotateBy) % 360 + 360) % 360));
    }
    out.addPage(copied);
  }

  onProgress?.(95, 'Saving PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  onProgress?.(100, 'Done');
  return toBlob(bytes);
}

/**
 * Scales and centers all pages onto a uniform target size (A4, Letter, Legal, A3, A5).
 */
export async function resizePdfPages(
  file: File,
  targetKey: keyof typeof PAGE_SIZES,
  orientation: 'portrait' | 'landscape' | 'auto',
  marginPt = 0
): Promise<Blob> {
  const src = await loadPdfDocument(file);
  const out = await PDFDocument.create();
  const base = PAGE_SIZES[targetKey] ?? PAGE_SIZES.A4;
  const srcPages = src.getPages();

  for (let i = 0; i < srcPages.length; i++) {
    const p = srcPages[i];
    const { width: sw, height: sh } = p.getSize();
    const isLandscape =
      orientation === 'landscape' || (orientation === 'auto' && sw > sh);
    const [tw, th] = isLandscape ? [base[1], base[0]] : base;
    const embedded = await out.embedPage(p);
    const newPage = out.addPage([tw, th]);
    const availW = Math.max(10, tw - marginPt * 2);
    const availH = Math.max(10, th - marginPt * 2);
    const scale = Math.min(availW / sw, availH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    newPage.drawPage(embedded, {
      x: (tw - dw) / 2,
      y: (th - dh) / 2,
      width: dw,
      height: dh,
    });
  }

  return toBlob(await out.save({ useObjectStreams: true }));
}

/**
 * Lossless structural optimization & optional metadata stripping.
 */
export async function optimizePdfStructure(
  file: File,
  options: { stripMetadata: boolean }
): Promise<Blob> {
  const src = await loadPdfDocument(file);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, src.getPageIndices());
  copied.forEach((p) => out.addPage(p));

  if (!options.stripMetadata) {
    const t = src.getTitle();
    const a = src.getAuthor();
    const s = src.getSubject();
    if (t) out.setTitle(t);
    if (a) out.setAuthor(a);
    if (s) out.setSubject(s);
  } else {
    clearMetadataFields(out);
  }

  return toBlob(await out.save({ useObjectStreams: true }));
}

export async function removePdfMetadata(file: File): Promise<Blob> {
  return optimizePdfStructure(file, { stripMetadata: true });
}

export async function updatePdfMetadata(
  file: File,
  fields: { title: string; author: string; subject: string; keywords: string; creator: string }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  doc.setTitle(fields.title);
  doc.setAuthor(fields.author);
  doc.setSubject(fields.subject);
  doc.setKeywords(
    fields.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
  );
  doc.setCreator(fields.creator);
  doc.setModificationDate(new Date());
  return toBlob(await doc.save({ useObjectStreams: true }));
}

export async function addTextToPdf(
  file: File,
  options: {
    text: string;
    pageIndices: number[];
    xPercent: number;
    yPercent: number;
    fontSize: number;
    colorHex: string;
    bold?: boolean;
  }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const font = await doc.embedFont(options.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica);
  const color = hexToRgb(options.colorHex);
  const cleanText = toWinAnsiSafe(options.text);
  if (!cleanText.trim()) throw new Error('Enter text containing standard characters to place on the PDF.');

  const lines = cleanText.split('\n');
  const pages = doc.getPages();
  for (const idx of options.pageIndices) {
    const page = pages[idx];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = (options.xPercent / 100) * width;
    const startY = ((100 - options.yPercent) / 100) * height;
    lines.forEach((line, lineIdx) => {
      page.drawText(line, {
        x,
        y: startY - lineIdx * (options.fontSize * 1.25),
        size: options.fontSize,
        font,
        color,
      });
    });
  }
  return toBlob(await doc.save({ useObjectStreams: true }));
}

export async function addWatermarkToPdf(
  file: File,
  options: {
    text: string;
    fontSize: number;
    opacity: number;
    angle: number;
    colorHex: string;
    position: 'center' | 'tiled';
  }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = hexToRgb(options.colorHex);
  const safe = toWinAnsiSafe(options.text).trim();
  if (!safe) throw new Error('Enter watermark text first.');

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(safe, options.fontSize);

    if (options.position === 'tiled') {
      const stepX = Math.max(tw + 90, 180);
      const stepY = Math.max(options.fontSize * 4, 140);
      for (let x = 20; x < width; x += stepX) {
        for (let y = 40; y < height; y += stepY) {
          page.drawText(safe, {
            x,
            y,
            size: options.fontSize,
            font,
            color,
            opacity: options.opacity,
            rotate: degrees(options.angle),
          });
        }
      }
    } else {
      const rad = (options.angle * Math.PI) / 180;
      const offsetX = (tw / 2) * Math.cos(rad);
      const offsetY = (tw / 2) * Math.sin(rad);
      page.drawText(safe, {
        x: width / 2 - offsetX,
        y: height / 2 - offsetY,
        size: options.fontSize,
        font,
        color,
        opacity: options.opacity,
        rotate: degrees(options.angle),
      });
    }
  }
  return toBlob(await doc.save({ useObjectStreams: true }));
}

function positionX(
  align: 'left' | 'center' | 'right',
  width: number,
  textWidth: number,
  margin = 28
): number {
  if (align === 'left') return margin;
  if (align === 'right') return Math.max(margin, width - textWidth - margin);
  return (width - textWidth) / 2;
}

export async function addPageNumbersToPdf(
  file: File,
  options: {
    position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right';
    format: 'number' | 'page-of' | 'slash';
    startNumber: number;
    skipFirst: boolean;
    fontSize: number;
    colorHex: string;
  }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const color = hexToRgb(options.colorHex);
  const pages = doc.getPages();
  const totalDisplayed = options.startNumber + pages.length - 1 - (options.skipFirst ? 1 : 0);

  pages.forEach((page, idx) => {
    if (options.skipFirst && idx === 0) return;
    const num = options.startNumber + idx - (options.skipFirst ? 1 : 0);
    let label = String(num);
    if (options.format === 'page-of') label = `Page ${num} of ${totalDisplayed}`;
    else if (options.format === 'slash') label = `${num} / ${totalDisplayed}`;

    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(label, options.fontSize);
    const isTop = options.position.startsWith('top');
    const align = options.position.endsWith('left')
      ? 'left'
      : options.position.endsWith('right')
      ? 'right'
      : 'center';

    page.drawText(label, {
      x: positionX(align, width, tw),
      y: isTop ? height - 24 : 20,
      size: options.fontSize,
      font,
      color,
    });
  });

  return toBlob(await doc.save({ useObjectStreams: true }));
}

export async function addBatesNumbering(
  file: File,
  options: {
    prefix: string;
    suffix: string;
    startNumber: number;
    digits: number;
    position: 'bottom-right' | 'bottom-left' | 'top-right';
    fontSize: number;
  }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const font = await doc.embedFont(StandardFonts.Courier);
  const safePrefix = toWinAnsiSafe(options.prefix);
  const safeSuffix = toWinAnsiSafe(options.suffix);
  const pages = doc.getPages();

  pages.forEach((page, idx) => {
    const seq = String(options.startNumber + idx).padStart(options.digits, '0');
    const label = `${safePrefix}${seq}${safeSuffix}`;
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(label, options.fontSize);
    const isTop = options.position.startsWith('top');
    const align = options.position.endsWith('left') ? 'left' : 'right';
    page.drawText(label, {
      x: positionX(align, width, tw, 24),
      y: isTop ? height - 22 : 18,
      size: options.fontSize,
      font,
      color: rgb(0.18, 0.18, 0.22),
    });
  });

  return toBlob(await doc.save({ useObjectStreams: true }));
}

export async function addHeadersFootersToPdf(
  file: File,
  options: {
    headerLeft: string;
    headerCenter: string;
    headerRight: string;
    footerLeft: string;
    footerCenter: string;
    footerRight: string;
    fontSize: number;
    skipFirst: boolean;
  }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const font: PDFFont = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  const drawSlot = (page: PDFPage, raw: string, y: number, align: 'left' | 'center' | 'right', idx: number) => {
    const expanded = toWinAnsiSafe(
      raw.replace(/\{page\}/gi, String(idx + 1)).replace(/\{total\}/gi, String(total))
    ).trim();
    if (!expanded) return;
    const { width } = page.getSize();
    const tw = font.widthOfTextAtSize(expanded, options.fontSize);
    page.drawText(expanded, {
      x: positionX(align, width, tw, 28),
      y,
      size: options.fontSize,
      font,
      color: rgb(0.28, 0.28, 0.34),
    });
  };

  pages.forEach((page, idx) => {
    if (options.skipFirst && idx === 0) return;
    const { height } = page.getSize();
    const headerY = height - 24;
    const footerY = 18;
    drawSlot(page, options.headerLeft, headerY, 'left', idx);
    drawSlot(page, options.headerCenter, headerY, 'center', idx);
    drawSlot(page, options.headerRight, headerY, 'right', idx);
    drawSlot(page, options.footerLeft, footerY, 'left', idx);
    drawSlot(page, options.footerCenter, footerY, 'center', idx);
    drawSlot(page, options.footerRight, footerY, 'right', idx);
  });

  return toBlob(await doc.save({ useObjectStreams: true }));
}

export async function addImageOverlayToPdf(
  file: File,
  imageBlob: Blob,
  imageMime: string,
  options: {
    pageIndices: number[];
    xPercent: number;
    yPercent: number;
    widthPercent: number;
    opacity?: number;
  }
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const bytes = new Uint8Array(await imageBlob.arrayBuffer());
  const img =
    imageMime === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);

  const pages = doc.getPages();
  for (const idx of options.pageIndices) {
    const page = pages[idx];
    if (!page) continue;
    const { width, height } = page.getSize();
    const drawW = (options.widthPercent / 100) * width;
    const drawH = (img.height / img.width) * drawW;
    const x = (options.xPercent / 100) * width;
    const y = ((100 - options.yPercent) / 100) * height - drawH;
    page.drawImage(img, {
      x: Math.max(0, Math.min(x, width - drawW)),
      y: Math.max(0, Math.min(y, height - drawH)),
      width: drawW,
      height: drawH,
      opacity: options.opacity ?? 1,
    });
  }

  return toBlob(await doc.save({ useObjectStreams: true }));
}

export async function cropPdfPages(
  file: File,
  marginsPt: { top: number; right: number; bottom: number; left: number },
  pageIndices?: number[]
): Promise<Blob> {
  const doc = await loadPdfDocument(file);
  const pages = doc.getPages();
  const targets = pageIndices ?? pages.map((_, i) => i);

  for (const idx of targets) {
    const page = pages[idx];
    if (!page) continue;
    const box = page.getMediaBox();
    const newX = box.x + marginsPt.left;
    const newY = box.y + marginsPt.bottom;
    const newW = box.width - marginsPt.left - marginsPt.right;
    const newH = box.height - marginsPt.top - marginsPt.bottom;
    if (newW < 24 || newH < 24) {
      throw new Error('Crop margins are too large and leave almost no visible page area.');
    }
    page.setCropBox(newX, newY, newW, newH);
    page.setMediaBox(newX, newY, newW, newH);
  }

  return toBlob(await doc.save({ useObjectStreams: true }));
}

export interface PdfHandoutOptions {
  pagesPerSheet: 2 | 4 | 6 | 9;
  sheetSize: 'A4' | 'Letter';
  orientation: 'auto' | 'portrait' | 'landscape';
  marginPt: number;
  gapPt: number;
  drawBorders: boolean;
  order: 'row' | 'column';
  showSheetNumbers: boolean;
  onProgress?: (pct: number, label: string) => void;
}

export function getHandoutGrid(
  pagesPerSheet: 2 | 4 | 6 | 9,
  landscape: boolean
): { cols: number; rows: number } {
  switch (pagesPerSheet) {
    case 2:
      return landscape ? { cols: 2, rows: 1 } : { cols: 1, rows: 2 };
    case 4:
      return { cols: 2, rows: 2 };
    case 6:
      return landscape ? { cols: 3, rows: 2 } : { cols: 2, rows: 3 };
    case 9:
      return { cols: 3, rows: 3 };
  }
}

/**
 * Arranges source PDF pages onto N-up printable handout sheets while preserving vector sharpness.
 */
export async function createPdfHandout(
  file: File,
  options: PdfHandoutOptions
): Promise<{ blob: Blob; sheetCount: number; sourcePageCount: number; cols: number; rows: number }> {
  options.onProgress?.(10, 'Reading PDF...');
  const src = await loadPdfDocument(file);
  const srcPages = src.getPages();
  if (srcPages.length === 0) {
    throw new Error('This PDF contains no pages.');
  }

  const out = await PDFDocument.create();
  const base = PAGE_SIZES[options.sheetSize] ?? PAGE_SIZES.A4;
  const firstSize = srcPages[0].getSize();
  const srcIsLandscape = firstSize.width > firstSize.height;

  const landscape =
    options.orientation === 'landscape'
      ? true
      : options.orientation === 'portrait'
      ? false
      : options.pagesPerSheet === 2
      ? !srcIsLandscape
      : options.pagesPerSheet === 6
      ? srcIsLandscape
      : srcIsLandscape;

  const [sheetW, sheetH] = landscape ? [base[1], base[0]] : base;
  const { cols, rows } = getHandoutGrid(options.pagesPerSheet, landscape);

  const margin = Math.max(0, Math.min(options.marginPt, Math.min(sheetW, sheetH) / 5));
  const gap = Math.max(0, Math.min(options.gapPt, 60));
  const footerReserve = options.showSheetNumbers ? 16 : 0;

  const gridW = sheetW - margin * 2;
  const gridH = sheetH - margin * 2 - footerReserve;
  const cellW = (gridW - gap * (cols - 1)) / cols;
  const cellH = (gridH - gap * (rows - 1)) / rows;

  const sheetCount = Math.ceil(srcPages.length / options.pagesPerSheet);
  const font = options.showSheetNumbers ? await out.embedFont(StandardFonts.Helvetica) : null;

  for (let s = 0; s < sheetCount; s++) {
    const startIdx = s * options.pagesPerSheet;
    const endIdx = Math.min(startIdx + options.pagesPerSheet, srcPages.length);
    const sheet = out.addPage([sheetW, sheetH]);

    for (let k = startIdx; k < endIdx; k++) {
      const slot = k - startIdx;
      const col = options.order === 'column' ? Math.floor(slot / rows) : slot % cols;
      const row = options.order === 'column' ? slot % rows : Math.floor(slot / cols);

      const cellX = margin + col * (cellW + gap);
      // PDF origin is bottom-left, so row 0 starts at top
      const cellY = margin + footerReserve + (rows - 1 - row) * (cellH + gap);

      const srcPage = srcPages[k];
      const { width: pw, height: ph } = srcPage.getSize();
      const embedded = await out.embedPage(srcPage);

      const pad = options.drawBorders ? 3 : 0;
      const innerW = Math.max(10, cellW - pad * 2);
      const innerH = Math.max(10, cellH - pad * 2);
      const scale = Math.min(innerW / pw, innerH / ph);
      const drawW = pw * scale;
      const drawH = ph * scale;

      const drawX = cellX + (cellW - drawW) / 2;
      const drawY = cellY + (cellH - drawH) / 2;

      sheet.drawPage(embedded, {
        x: drawX,
        y: drawY,
        width: drawW,
        height: drawH,
      });

      if (options.drawBorders) {
        sheet.drawRectangle({
          x: cellX,
          y: cellY,
          width: cellW,
          height: cellH,
          borderColor: rgb(0.68, 0.7, 0.74),
          borderWidth: 0.75,
        });
      }

      options.onProgress?.(
        10 + Math.round(((k + 1) / srcPages.length) * 80),
        `Placing page ${k + 1} of ${srcPages.length}...`
      );
    }

    if (font && options.showSheetNumbers) {
      const label = `Sheet ${s + 1} / ${sheetCount}`;
      const size = 8.5;
      const tw = font.widthOfTextAtSize(label, size);
      sheet.drawText(label, {
        x: (sheetW - tw) / 2,
        y: Math.max(8, margin * 0.45),
        size,
        font,
        color: rgb(0.4, 0.42, 0.46),
      });
    }
  }

  options.onProgress?.(94, 'Saving handout PDF...');
  const bytes = await out.save({ useObjectStreams: true });
  options.onProgress?.(100, 'Done');
  return {
    blob: toBlob(bytes),
    sheetCount,
    sourcePageCount: srcPages.length,
    cols,
    rows,
  };
}

export function suggestPdfFilename(original: string, suffix: string): string {
  return replaceExtension(`${stripExtension(sanitizeFilename(original, 'document'))}_${suffix}`, 'pdf');
}
