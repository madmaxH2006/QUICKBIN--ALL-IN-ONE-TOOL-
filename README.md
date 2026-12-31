<p align="center">
  <img src="./public/assets/aistudio/Quick_File_Bin_Icon_075d57c8.png" alt="QUICKBIN Logo" width="120" />
</p>

<h1 align="center">QUICKBIN</h1>

<p align="center"><strong>Everything you need. One quick bin.</strong></p>

A free, privacy-first browser utility toolbox built for university students (especially Lovely Professional University / LPU students) and everyday document workflows. No login, no watermarks, no artificial limits, and client-side processing by default.

## Key Capabilities

- **Universal Dropzone & Instant Search (`Ctrl+K` / `Cmd+K`)**: Drop files on the homepage to detect file signatures (magic bytes), see recommended tools, and launch directly with your files loaded.
- **PDF Organization**: Merge (PDFs + images), Split (every N or custom ranges → ZIP), Extract, Delete, Reorder, Rotate, Resize (A4/Letter/Legal/A3/A5), Duplicate, Reverse, and full visual Organize workspace.
- **PDF Optimization & Inspection**: Compress (Lossless stream packing, Balanced, Strong), Optimize structure, Remove metadata, Edit metadata, and full Inspector (version, dimensions, fonts, AcroForm, bookmarks, SHA-256).
- **PDF Editing**: Add Text, Add Image, Watermark (diagonal/tiled), Page Numbers, Bates Numbering, Headers & Footers (`{page}` / `{total}`), Sign PDF (drawn or uploaded signature), **destructive rasterized Redact PDF** (flattens pixels & wipes metadata), and Crop PDF.
- **PDF Conversion**: Images / JPG / PNG / WebP / HEIC to PDF (including `Ctrl+V` clipboard paste), PDF to JPG / PNG / WebP / Screenshots, PDF to Text, and PDF to sanitized HTML.
- **Image Tools**: Compress, Resize, Convert (JPG/PNG/WebP/HEIC where browser-supported), Crop, Rotate, Flip, Watermark, EXIF/Metadata Inspector, EXIF Remover, Dimension Inspector, and Batch ZIP Processor.
- **Student Essentials**: Assignment PDF Merger, Screenshot to PDF, DOCX to PDF outline, PPTX to PDF outline, PDF to PPTX (image slides via `pptxgenjs`), PDF to Word-compatible `.doc`, Browser OCR (`tesseract.js`), Word/Character Counter, Case Converter, Text Cleaner, Duplicate Line Remover, QR Code Generator (PNG & SVG), File Size Checker (1–25 MB portal checks + SHA-256), ZIP Creator, and ZIP Extractor.

## Running Locally in VS Code

1. Open this folder in VS Code.
2. Make sure Node.js 18+ (20+ recommended) is installed.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open the local URL shown in the terminal (default: `http://localhost:3000`).

### Scripts

- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Production build to `dist/`
- `npm run preview` — Preview the production build locally
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run unit tests for core utilities

## Privacy & Processing Notes

- **Local by default**: PDFs, images, text, and archives stay inside browser memory and are processed via `pdf-lib`, `pdfjs-dist`, Canvas API, `jszip`, `mammoth`, `pptxgenjs`, `qrcode`, and Web Crypto.
- **Honest limitations**:
  - `DOCX → PDF` and `PPTX → PDF` run locally as text-focused outline PDFs. Exact Word/PowerPoint visual rendering requires desktop software or a server-side LibreOffice pipeline.
  - `PDF → PPTX` embeds crisp page images onto slides so visual layout matches exactly; text inside slides is not editable.
  - `HEIC` decoding depends on OS/browser codecs (supported natively in Safari on macOS/iOS).
  - `OCR Text Extractor` runs locally via `tesseract.js`; on first use it downloads English language data (~10–15 MB) from a public CDN while keeping your file on your device.
  - `Redact PDF` and `Balanced/Strong Compress PDF` flatten pages to raster pixels so hidden text cannot be copied or recovered after redaction.
- **Local storage**: Only favorites and recently used tool IDs are stored in `localStorage`.

<h1 align="center">WHAT'S NEW ?</h1>

**Updated:** December 31, 2026

- **PDF Handout Maker** *(PDF Tools → Organization)* — Place 2, 4, 6, or 9 pages onto a single printable A4 or Letter sheet with custom margins, borders, page order, and optional sheet numbers to cut note printing costs by up to 75% (4-up) or 89% (9-up) while keeping vector text sharp.
- **Signature Background Cleaner** *(Image Tools)* — Remove gray paper shadows from handwritten signature photos with auto/manual thresholding, stroke softness, ink color options (Black, Blue, Navy, or Original), auto-trim, and transparent PNG or white JPG/PNG export — ready to hand straight off to **Sign PDF**.
- **Passport / ID Photo Maker** *(Image Tools)* — Crop portraits to exact 300 DPI presets (India/Passport `35×45 mm`, Exam/Admit Card, US Visa `2×2 in`, Stamp, or Square) with drag-to-align guides, and export a single photo or a tiled `4×6 in` / `A4` print sheet with cut lines.
- **Password & Token Generator** *(Student Tools)* — Generate strong passwords, Hex/Base64URL/Alphanumeric API tokens, UUID v4 IDs, and memorable passphrases completely offline using the browser Web Crypto API (`crypto.getRandomValues`) with live entropy strength estimates.
