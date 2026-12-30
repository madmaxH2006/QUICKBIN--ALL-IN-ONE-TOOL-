import { ShieldCheck, Info } from 'lucide-react';
import type { RouteState } from '../types';

interface AboutPageProps {
  mode: 'about' | 'privacy';
  onNavigate: (next: RouteState) => void;
}

export function AboutPage({ mode, onNavigate }: AboutPageProps) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-3 pb-6 border-b border-[#292932]">
        <div className="flex items-center gap-2 text-xs text-[#B8F36B]">
          {mode === 'privacy' ? (
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
          )}
          <span>{mode === 'privacy' ? 'Privacy & Architecture' : 'About QUICKBIN'}</span>
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
          {mode === 'privacy'
            ? 'Your files stay on your device.'
            : 'Fast, honest file utilities built for students.'}
        </h1>
        <p className="text-[15px] text-[#92929E] leading-relaxed">
          QUICKBIN was created for Lovely Professional University (LPU) students and anyone tired of paywalled, watermarked, ad-heavy PDF converters when a submission portal closes in ten minutes.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F4F4F5]">How local processing works</h2>
        <p className="text-sm text-[#92929E] leading-relaxed">
          Almost every operation in QUICKBIN runs entirely inside your web browser using open-source JavaScript libraries (<span className="font-mono text-[#F4F4F5]">pdf-lib</span>, <span className="font-mono text-[#F4F4F5]">PDF.js</span>, <span className="font-mono text-[#F4F4F5]">Canvas API</span>, <span className="font-mono text-[#F4F4F5]">JSZip</span>, <span className="font-mono text-[#F4F4F5]">mammoth</span>, <span className="font-mono text-[#F4F4F5]">PptxGenJS</span>, <span className="font-mono text-[#F4F4F5]">qrcode</span>, and Web Crypto). Your PDFs, photos, and assignments are never uploaded to a server or stored in any database.
        </p>
        <p className="text-sm text-[#92929E] leading-relaxed">
          Only your favorites and recently used tool IDs are stored in your browser&apos;s <span className="font-mono text-[#F4F4F5]">localStorage</span>. Nothing about your files is ever tracked or logged.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F4F4F5]">Transparent format limitations</h2>
        <ul className="space-y-2.5 text-sm text-[#92929E] leading-relaxed list-disc pl-5">
          <li>
            <strong className="text-[#F4F4F5] font-medium">DOCX to PDF &amp; PPTX to PDF:</strong> Run locally by extracting text structure and generating clean outline PDFs. Exact Word/PowerPoint visual layout, themes, and animations require desktop software or a dedicated LibreOffice server.
          </li>
          <li>
            <strong className="text-[#F4F4F5] font-medium">PDF to PPTX:</strong> Pages are rendered as crisp images on slides so formatting stays identical, though text is not individually editable in PowerPoint.
          </li>
          <li>
            <strong className="text-[#F4F4F5] font-medium">HEIC conversion:</strong> Relies on your browser&apos;s built-in image decoder (supported natively in Safari on macOS/iOS; Chrome/Firefox may reject HEIC files).
          </li>
          <li>
            <strong className="text-[#F4F4F5] font-medium">OCR Text Extractor:</strong> Runs Tesseract.js in your browser. On its first run, the browser downloads English OCR language data (~10–15 MB) from a public CDN; your image itself is never sent out.
          </li>
          <li>
            <strong className="text-[#F4F4F5] font-medium">Redaction &amp; Strong Compression:</strong> Both flatten pages to raster pixels. Redaction permanently paints opaque black boxes into the pixel buffer and clears metadata so redacted text cannot be copied or recovered.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#F4F4F5]">Large files &amp; browser memory</h2>
        <p className="text-sm text-[#92929E] leading-relaxed">
          Because files stay inside browser memory rather than cloud servers, very large PDFs (100 MB+) or hundreds of high-resolution images can feel slow on mobile phones. Use a desktop browser when possible, or split large documents into smaller parts first.
        </p>
      </section>

      <div className="pt-4 border-t border-[#292932] flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'directory', category: 'all' })}
          className="h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] text-[#0B0B0D] text-sm font-semibold cursor-pointer"
        >
          Browse all tools
        </button>
        <button
          type="button"
          onClick={() => onNavigate({ view: 'contact' })}
          className="h-10 px-4 rounded-md bg-[#131318] border border-[#292932] hover:border-[#393946] text-sm text-[#F4F4F5] cursor-pointer"
        >
          Contact the dev
        </button>
        <button
          type="button"
          onClick={() => onNavigate({ view: 'home' })}
          className="h-10 px-4 rounded-md bg-[#131318] border border-[#292932] hover:border-[#393946] text-sm text-[#F4F4F5] cursor-pointer"
        >
          Back to home
        </button>
      </div>
    </div>
  );
}
