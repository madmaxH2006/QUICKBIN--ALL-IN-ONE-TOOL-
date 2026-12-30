import JSZip from 'jszip';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { sanitizeFilename, stripExtension } from './fileUtils';
import { toWinAnsiSafe } from './pdfEngine';
import { closePdfJsDocument, openPdfJsDocument, renderPageToCanvas } from './pdfRender';
export {
  cleanTextContent,
  computeTextMetrics,
  convertTextCase,
  deduplicateLines,
  type TextMetrics,
} from './textUtils';

export async function extractTextFromDocx(file: File): Promise<{ rawText: string; warnings: string[] }> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return {
    rawText: result.value,
    warnings: result.messages.map((m) => m.message),
  };
}

/**
 * Wraps plain text paragraphs onto A4 PDF pages cleanly using pdf-lib.
 */
export async function textToPdfBlob(
  title: string,
  sections: Array<{ heading?: string; body: string }>
): Promise<Blob> {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const bodySize = 10.5;
  const lineHeight = 15.5;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  const drawWrapped = (text: string, font: typeof regular, size: number, color = rgb(0.12, 0.12, 0.15)) => {
    const safe = toWinAnsiSafe(text);
    const paragraphs = safe.split(/\r?\n/);
    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        y -= lineHeight * 0.55;
        ensureSpace(lineHeight);
        continue;
      }
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
          ensureSpace(lineHeight);
          page.drawText(line, { x: margin, y, size, font, color });
          y -= lineHeight;
          line = word;
        } else {
          line = test;
        }
      }
      if (line) {
        ensureSpace(lineHeight);
        page.drawText(line, { x: margin, y, size, font, color });
        y -= lineHeight;
      }
    }
  };

  drawWrapped(title, bold, 16, rgb(0.08, 0.08, 0.1));
  y -= 10;

  sections.forEach((sec, idx) => {
    if (idx > 0 && sec.heading) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    if (sec.heading) {
      drawWrapped(sec.heading, bold, 12.5, rgb(0.15, 0.15, 0.2));
      y -= 6;
    }
    drawWrapped(sec.body || '(No text found)', regular, bodySize);
  });

  const bytes = await doc.save({ useObjectStreams: true });
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
}

export async function docxToOutlinePdf(file: File): Promise<{ pdfBlob: Blob; charCount: number }> {
  const { rawText } = await extractTextFromDocx(file);
  const title = stripExtension(sanitizeFilename(file.name, 'document'));
  const pdfBlob = await textToPdfBlob(title, [{ body: rawText || 'No text content was extracted from this document.' }]);
  return { pdfBlob, charCount: rawText.length };
}

/**
 * Parses PPTX slide XML files directly with JSZip and generates an outline PDF locally.
 */
export async function pptxToOutlinePdf(
  file: File
): Promise<{ pdfBlob: Blob; slideCount: number; previewSlides: Array<{ slide: number; text: string }> }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] ?? '0', 10);
      const nb = parseInt(b.match(/\d+/)?.[0] ?? '0', 10);
      return na - nb;
    });

  if (slidePaths.length === 0) {
    throw new Error('No slides were found inside this PPTX archive.');
  }

  const parser = new DOMParser();
  const previewSlides: Array<{ slide: number; text: string }> = [];

  for (let i = 0; i < slidePaths.length; i++) {
    const xmlStr = await zip.files[slidePaths[i]].async('string');
    const xml = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphs = Array.from(xml.getElementsByTagName('a:p'));
    const lines = paragraphs
      .map((p) =>
        Array.from(p.getElementsByTagName('a:t'))
          .map((t) => t.textContent ?? '')
          .join('')
          .trim()
      )
      .filter(Boolean);
    previewSlides.push({
      slide: i + 1,
      text: lines.join('\n') || '(No text on this slide)',
    });
  }

  const title = stripExtension(sanitizeFilename(file.name, 'presentation'));
  const pdfBlob = await textToPdfBlob(
    title,
    previewSlides.map((s) => ({ heading: `Slide ${s.slide}`, body: s.text }))
  );

  return { pdfBlob, slideCount: slidePaths.length, previewSlides };
}

/**
 * Renders every PDF page as an image and embeds it cleanly into a real PPTX deck via PptxGenJS.
 */
export async function pdfToPptxBlob(
  file: File,
  options: { scale?: number; onProgress?: (pct: number, label: string) => void } = {}
): Promise<{ blob: Blob; slideCount: number }> {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pdf = await openPdfJsDocument(file);
  const pptx = new PptxGenJS();
  pptx.title = stripExtension(sanitizeFilename(file.name, 'slides'));
  const firstPage = await pdf.getPage(1);
  const firstVp = firstPage.getViewport({ scale: 1 });
  const isWide = firstVp.width >= firstVp.height;
  pptx.defineLayout({
    name: 'QUICKBIN',
    width: isWide ? 10 : 7.5,
    height: isWide ? 10 * (firstVp.height / firstVp.width) : 7.5 * (firstVp.height / firstVp.width),
  });
  pptx.layout = 'QUICKBIN';

  const slideW = isWide ? 10 : 7.5;
  const slideH = slideW * (firstVp.height / firstVp.width);
  const scale = options.scale ?? 1.8;

  for (let i = 1; i <= pdf.numPages; i++) {
    options.onProgress?.(
      Math.round(((i - 1) / pdf.numPages) * 90),
      `Converting page ${i} of ${pdf.numPages} to slide...`
    );
    const canvas = await renderPageToCanvas(pdf, i, scale);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const slide = pptx.addSlide();
    slide.addImage({ data: dataUrl, x: 0, y: 0, w: slideW, h: slideH });
  }

  await closePdfJsDocument(pdf);
  options.onProgress?.(95, 'Generating PPTX...');
  const out = await pptx.write({ outputType: 'blob' });
  options.onProgress?.(100, 'Done');
  return { blob: out as Blob, slideCount: pdf.numPages };
}

export function buildWordCompatibleDoc(
  title: string,
  pages: Array<{ pageNumber: number; text: string }>
): Blob {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = pages
    .map(
      (p) =>
        `<h3>Page ${p.pageNumber}</h3>${p.text
          .split('\n')
          .filter((l) => l.trim())
          .map((l) => `<p>${esc(l)}</p>`)
          .join('')}`
    )
    .join('<hr/>');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(
    title
  )}</title></head><body style="font-family:Calibri,Arial,sans-serif;line-height:1.45;"><h1>${esc(
    title
  )}</h1>${body}</body></html>`;
  return new Blob(['\ufeff', html], { type: 'application/msword' });
}

export async function createZipArchive(
  files: File[],
  level: number,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const file of files) {
    let name = sanitizeFilename(file.name, 'file');
    const count = usedNames.get(name) ?? 0;
    usedNames.set(name, count + 1);
    if (count > 0) {
      const dot = name.lastIndexOf('.');
      name = dot > 0 ? `${name.slice(0, dot)}_${count}${name.slice(dot)}` : `${name}_${count}`;
    }
    zip.file(name, await file.arrayBuffer());
  }

  return zip.generateAsync(
    {
      type: 'blob',
      compression: level > 0 ? 'DEFLATE' : 'STORE',
      compressionOptions: { level: Math.max(1, Math.min(9, level)) },
    },
    (meta) => onProgress?.(Math.round(meta.percent))
  );
}

export interface ZipEntryInfo {
  name: string;
  size: number;
  dir: boolean;
  date: Date | null;
}

export async function readZipArchive(file: File): Promise<{ zip: JSZip; entries: ZipEntryInfo[] }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries: ZipEntryInfo[] = [];
  zip.forEach((relativePath, entry) => {
    const unsafe = relativePath.includes('..') || relativePath.startsWith('/');
    if (unsafe) return;
    entries.push({
      name: relativePath,
      size: (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0,
      dir: entry.dir,
      date: entry.date ?? null,
    });
  });
  return { zip, entries: entries.sort((a, b) => a.name.localeCompare(b.name)) };
}

export async function generateQrOutputs(
  text: string,
  options: { width: number; darkColor: string; lightColor: string }
): Promise<{ pngDataUrl: string; svgString: string }> {
  const pngDataUrl = await QRCode.toDataURL(text, {
    width: options.width,
    margin: 2,
    color: { dark: options.darkColor, light: options.lightColor },
    errorCorrectionLevel: 'M',
  });
  const svgString = await QRCode.toString(text, {
    type: 'svg',
    width: options.width,
    margin: 2,
    color: { dark: options.darkColor, light: options.lightColor },
    errorCorrectionLevel: 'M',
  });
  return { pngDataUrl, svgString };
}

export async function runBrowserOcr(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<string> {
  const Tesseract = await import('tesseract.js');
  let target: File | HTMLCanvasElement = file;

  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    onProgress?.(5, 'Rendering first PDF page for OCR...');
    const pdf = await openPdfJsDocument(file);
    target = await renderPageToCanvas(pdf, 1, 2.0);
    await closePdfJsDocument(pdf);
  }

  const worker = await Tesseract.createWorker('eng', 1, {
    logger: (m) => {
      if (typeof m.progress === 'number') {
        onProgress?.(Math.round(10 + m.progress * 88), m.status || 'Recognizing text...');
      }
    },
  });

  try {
    const result = await worker.recognize(target);
    onProgress?.(100, 'Complete');
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}
