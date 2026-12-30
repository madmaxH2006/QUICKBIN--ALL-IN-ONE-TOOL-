import { useEffect, useState } from 'react';
import { Check, Copy, Download, Loader2 } from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import { extractTextFromPdf } from '../lib/pdfRender';
import {
  buildWordCompatibleDoc,
  cleanTextContent,
  computeTextMetrics,
  convertTextCase,
  createZipArchive,
  deduplicateLines,
  docxToOutlinePdf,
  extractTextFromDocx,
  generateQrOutputs,
  pdfToPptxBlob,
  pptxToOutlinePdf,
  readZipArchive,
  runBrowserOcr,
  type ZipEntryInfo,
} from '../lib/studentEngine';
import {
  computeSha256Hex,
  downloadBlob,
  formatBytes,
  humanizeError,
  replaceExtension,
  sanitizeFilename,
  stripExtension,
} from '../lib/fileUtils';
import type JSZip from 'jszip';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface StudentToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

const PORTAL_LIMITS_MB = [1, 2, 5, 10, 25];

export function StudentTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: StudentToolProps) {
  const [textInput, setTextInput] = useState('');
  const [copied, setCopied] = useState(false);

  // Cleaner / Dedupe
  const [collapseSpaces, setCollapseSpaces] = useState(true);
  const [trimLines, setTrimLines] = useState(true);
  const [removeBlank, setRemoveBlank] = useState(true);
  const [unwrapPdf, setUnwrapPdf] = useState(true);
  const [caseSens, setCaseSens] = useState(false);
  const [sortOrder, setSortOrder] = useState<'none' | 'asc' | 'desc'>('asc');

  // QR
  const [qrText, setQrText] = useState('https://quickbin.local');
  const [qrSize, setQrSize] = useState(512);
  const [qrDark, setQrDark] = useState('#0B0B0D');
  const [qrLight, setQrLight] = useState('#FFFFFF');
  const [qrPng, setQrPng] = useState('');
  const [qrSvg, setQrSvg] = useState('');

  // ZIP
  const [zipLevel, setZipLevel] = useState(6);
  const [zipEntries, setZipEntries] = useState<ZipEntryInfo[]>([]);
  const [zipObj, setZipObj] = useState<JSZip | null>(null);

  // File size checker hashes
  const [hashes, setHashes] = useState<Record<string, string>>({});

  // OCR / conversion results
  const [ocrText, setOcrText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const primary = files[0]?.file ?? null;

  // Load text files into word counter / text tools automatically
  useEffect(() => {
    if (!primary) return;
    if (tool.workspace === 'student-word-count') {
      void (async () => {
        try {
          if (primary.name.toLowerCase().endsWith('.pdf')) {
            const r = await extractTextFromPdf(primary);
            setTextInput(r.fullText);
          } else if (primary.name.toLowerCase().endsWith('.docx')) {
            const r = await extractTextFromDocx(primary);
            setTextInput(r.rawText);
          } else {
            setTextInput(await primary.text());
          }
        } catch (err) {
          setError(humanizeError(err));
        }
      })();
    } else if (
      ['student-case', 'student-clean', 'student-dedupe'].includes(tool.workspace)
    ) {
      void primary.text().then(setTextInput).catch(() => {});
    } else if (tool.workspace === 'student-zip-extract') {
      void readZipArchive(primary)
        .then(({ zip, entries }) => {
          setZipObj(zip);
          setZipEntries(entries);
        })
        .catch((err) => setError(humanizeError(err)));
    }
  }, [primary, tool.workspace]);

  // Compute SHA-256 for file size checker
  useEffect(() => {
    if (tool.workspace !== 'student-size-check') return;
    files.forEach((f) => {
      if (hashes[f.id]) return;
      void computeSha256Hex(f.file).then((h) => {
        setHashes((prev) => ({ ...prev, [f.id]: h }));
      });
    });
  }, [files, tool.workspace, hashes]);

  // Live QR preview
  useEffect(() => {
    if (tool.workspace !== 'student-qr' || !qrText.trim()) {
      setQrPng('');
      setQrSvg('');
      return;
    }
    void generateQrOutputs(qrText.trim(), {
      width: qrSize,
      darkColor: qrDark,
      lightColor: qrLight,
    })
      .then((res) => {
        setQrPng(res.pngDataUrl);
        setQrSvg(res.svgString);
      })
      .catch(() => {});
  }, [tool.workspace, qrText, qrSize, qrDark, qrLight]);

  const copyText = (value: string) => {
    void navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleFileAction = async () => {
    setError(null);
    setOutput(null);
    setOcrText('');
    setProcessing(true);
    setProgress(10);
    try {
      if (tool.workspace === 'student-zip-create') {
        if (files.length === 0) throw new Error('Add at least one file to archive.');
        const blob = await createZipArchive(
          files.map((f) => f.file),
          zipLevel,
          setProgress
        );
        setOutput({
          blob,
          filename: 'quickbin_archive.zip',
          mime: 'application/zip',
          size: blob.size,
          originalSize: files.reduce((a, b) => a + b.size, 0),
          summary: `${files.length} files zipped`,
        });
      } else if (!primary) {
        throw new Error('Select a file first.');
      } else if (tool.workspace === 'student-docx-to-pdf') {
        setStatus('Reading Word document text...');
        const res = await docxToOutlinePdf(primary);
        setOutput({
          blob: res.pdfBlob,
          filename: replaceExtension(primary.name, 'pdf'),
          mime: 'application/pdf',
          size: res.pdfBlob.size,
          summary: `${res.charCount.toLocaleString()} characters typeset`,
        });
      } else if (tool.workspace === 'student-pptx-to-pdf') {
        setStatus('Extracting slide text...');
        const res = await pptxToOutlinePdf(primary);
        setOutput({
          blob: res.pdfBlob,
          filename: replaceExtension(`${stripExtension(primary.name)}_outline`, 'pdf'),
          mime: 'application/pdf',
          size: res.pdfBlob.size,
          summary: `${res.slideCount} slide outline pages`,
        });
      } else if (tool.workspace === 'student-pdf-to-pptx') {
        const res = await pdfToPptxBlob(primary, {
          onProgress: (p, l) => {
            setProgress(p);
            setStatus(l);
          },
        });
        setOutput({
          blob: res.blob,
          filename: replaceExtension(primary.name, 'pptx'),
          mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          size: res.blob.size,
          summary: `${res.slideCount} slides created`,
        });
      } else if (tool.workspace === 'student-pdf-to-docx') {
        setStatus('Extracting PDF text to Word-compatible .doc...');
        const res = await extractTextFromPdf(primary, setProgress);
        const blob = buildWordCompatibleDoc(stripExtension(sanitizeFilename(primary.name)), res.pages);
        setOutput({
          blob,
          filename: replaceExtension(primary.name, 'doc'),
          mime: 'application/msword',
          size: blob.size,
          summary: `${res.pages.length} pages exported`,
        });
      } else if (tool.workspace === 'student-ocr') {
        const text = await runBrowserOcr(primary, (p, s) => {
          setProgress(p);
          setStatus(s);
        });
        setOcrText(text);
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        setOutput({
          blob,
          filename: replaceExtension(`${stripExtension(primary.name)}_ocr`, 'txt'),
          mime: 'text/plain',
          size: blob.size,
          summary: `${text.trim().split(/\s+/).filter(Boolean).length} words recognized`,
        });
      }
    } catch (err) {
      setError(humanizeError(err));
    } finally {
      setProcessing(false);
    }
  };

  // Word counter
  if (tool.workspace === 'student-word-count') {
    const m = computeTextMetrics(textInput);
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            ['Words', m.words],
            ['Characters', m.characters],
            ['No spaces', m.charactersNoSpaces],
            ['Sentences', m.sentences],
            ['Paragraphs', m.paragraphs],
            ['Lines', m.lines],
            ['Read time', m.readingTimeMin ? `${m.readingTimeMin}m` : '0m'],
          ].map(([label, val]) => (
            <div key={String(label)} className="p-3 rounded-lg bg-[#131318] border border-[#292932]">
              <p className="text-[11px] text-[#92929E]">{label}</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-[#F4F4F5] mt-0.5">
                {val}
              </p>
            </div>
          ))}
        </div>
        <textarea
          rows={11}
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Paste your essay, report abstract, or assignment text here..."
          className="w-full rounded-lg bg-[#131318] border border-[#292932] p-4 text-sm text-[#F4F4F5] placeholder-[#6E6E7A] leading-relaxed focus:border-[#9B7BFF]"
        />
        <FileWorkspace
          files={files}
          accept={tool.accept}
          multiple={false}
          onAddFiles={onAddFiles}
          onRemoveFile={onRemoveFile}
          onClearAll={onClearAll}
          label="Or load a TXT, PDF, or DOCX file to count"
        />
      </div>
    );
  }

  // Text Case Converter
  if (tool.workspace === 'student-case') {
    return (
      <div className="space-y-4">
        <textarea
          rows={9}
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Paste or type text to transform..."
          className="w-full rounded-lg bg-[#131318] border border-[#292932] p-4 text-sm text-[#F4F4F5] placeholder-[#6E6E7A] leading-relaxed"
        />
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['upper', 'UPPERCASE'],
              ['lower', 'lowercase'],
              ['title', 'Title Case'],
              ['sentence', 'Sentence case'],
              ['camel', 'camelCase'],
              ['snake', 'snake_case'],
              ['kebab', 'kebab-case'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTextInput((t) => convertTextCase(t, mode))}
              className="px-3.5 py-2 rounded-md bg-[#191920] border border-[#292932] hover:border-[#9B7BFF]/70 text-xs font-medium text-[#F4F4F5] cursor-pointer"
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            disabled={!textInput}
            onClick={() => copyText(textInput)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#9B7BFF] text-[#0B0B0D] text-xs font-semibold disabled:opacity-40 cursor-pointer ml-auto"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy text'}
          </button>
        </div>
      </div>
    );
  }

  // Text Cleaner
  if (tool.workspace === 'student-clean') {
    const cleaned = cleanTextContent(textInput, {
      collapseSpaces,
      trimLines,
      removeBlankLines: removeBlank,
      unwrapPdfLines: unwrapPdf,
    });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-5 p-4 rounded-lg bg-[#131318] border border-[#292932] text-xs text-[#F4F4F5]">
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={unwrapPdf} onChange={(e) => setUnwrapPdf(e.target.checked)} className="accent-[#9B7BFF]" />Fix broken PDF line wraps</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={collapseSpaces} onChange={(e) => setCollapseSpaces(e.target.checked)} className="accent-[#9B7BFF]" />Collapse extra spaces</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={trimLines} onChange={(e) => setTrimLines(e.target.checked)} className="accent-[#9B7BFF]" />Trim line ends</label>
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={removeBlank} onChange={(e) => setRemoveBlank(e.target.checked)} className="accent-[#9B7BFF]" />Remove blank lines</label>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <textarea rows={11} value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="Paste messy text here..." className="w-full rounded-lg bg-[#131318] border border-[#292932] p-4 text-sm text-[#F4F4F5] placeholder-[#6E6E7A]" />
          <div className="relative">
            <textarea rows={11} readOnly value={cleaned} placeholder="Cleaned output appears here..." className="w-full rounded-lg bg-[#0B0B0D] border border-[#292932] p-4 text-sm text-[#F4F4F5] placeholder-[#6E6E7A]" />
            <button type="button" disabled={!cleaned} onClick={() => copyText(cleaned)} className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#191920] border border-[#292932] text-xs text-[#F4F4F5] cursor-pointer disabled:opacity-40">
              {copied ? <Check className="w-3 h-3 text-[#B8F36B]" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Duplicate line remover
  if (tool.workspace === 'student-dedupe') {
    const res = deduplicateLines(textInput, {
      caseSensitive: caseSens,
      trim: true,
      sort: sortOrder,
      dropEmpty: true,
    });
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-[#131318] border border-[#292932] text-xs text-[#F4F4F5]">
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={caseSens} onChange={(e) => setCaseSens(e.target.checked)} className="accent-[#9B7BFF]" />Case-sensitive</label>
            <label className="flex items-center gap-2">Sort
              <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)} className="bg-[#0B0B0D] border border-[#292932] rounded px-2 py-1 text-xs text-[#F4F4F5]">
                <option value="none">Keep order</option>
                <option value="asc">A → Z</option>
                <option value="desc">Z → A</option>
              </select>
            </label>
          </div>
          <span className="font-mono tabular-nums text-[#92929E]">
            {res.uniqueCount} unique · {res.removedCount} removed
          </span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <textarea rows={11} value={textInput} onChange={(e) => setTextInput(e.target.value)} placeholder="One entry per line..." className="w-full rounded-lg bg-[#131318] border border-[#292932] p-4 text-sm font-mono text-[#F4F4F5] placeholder-[#6E6E7A]" />
          <div className="relative">
            <textarea rows={11} readOnly value={res.output} className="w-full rounded-lg bg-[#0B0B0D] border border-[#292932] p-4 text-sm font-mono text-[#F4F4F5]" />
            <button type="button" disabled={!res.output} onClick={() => copyText(res.output)} className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#191920] border border-[#292932] text-xs text-[#F4F4F5] cursor-pointer disabled:opacity-40">
              {copied ? <Check className="w-3 h-3 text-[#B8F36B]" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // QR Generator
  if (tool.workspace === 'student-qr') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-4">
          <label className="block space-y-1.5 text-xs text-[#92929E]">
            <span>URL, text, email, or phone</span>
            <textarea rows={4} value={qrText} onChange={(e) => setQrText(e.target.value)} className="w-full rounded-md bg-[#0B0B0D] border border-[#292932] p-3 text-sm text-[#F4F4F5] font-mono" />
          </label>
          <div className="grid grid-cols-3 gap-3 text-xs text-[#92929E]">
            <label className="space-y-1.5"><span>Size ({qrSize}px)</span><select value={qrSize} onChange={(e) => setQrSize(Number(e.target.value))} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] px-2 text-sm text-[#F4F4F5]"><option value={256}>256 px</option><option value={512}>512 px</option><option value={1024}>1024 px</option></select></label>
            <label className="space-y-1.5"><span>Foreground</span><input type="color" value={qrDark} onChange={(e) => setQrDark(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] p-1 cursor-pointer" /></label>
            <label className="space-y-1.5"><span>Background</span><input type="color" value={qrLight} onChange={(e) => setQrLight(e.target.value)} className="w-full h-9 rounded bg-[#0B0B0D] border border-[#292932] p-1 cursor-pointer" /></label>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              disabled={!qrPng}
              onClick={async () => {
                const res = await fetch(qrPng);
                downloadBlob(await res.blob(), 'quickbin_qr.png');
              }}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] text-[#0B0B0D] text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button
              type="button"
              disabled={!qrSvg}
              onClick={() => downloadBlob(new Blob([qrSvg], { type: 'image/svg+xml' }), 'quickbin_qr.svg')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-[#191920] border border-[#292932] hover:border-[#393946] text-sm text-[#F4F4F5] disabled:opacity-40 cursor-pointer"
            >
              Download SVG
            </button>
          </div>
        </div>
        <div className="lg:col-span-2 rounded-lg bg-[#131318] border border-[#292932] p-6 flex items-center justify-center">
          {qrPng ? (
            <img src={qrPng} alt="Generated QR code" className="w-56 h-56 rounded border border-[#292932]" />
          ) : (
            <span className="text-xs text-[#6E6E7A]">Enter content to generate QR</span>
          )}
        </div>
      </div>
    );
  }

  // File Size Checker
  if (tool.workspace === 'student-size-check') {
    return (
      <div className="space-y-5">
        <FileWorkspace files={files} accept="*/*" multiple onAddFiles={onAddFiles} onRemoveFile={onRemoveFile} onClearAll={onClearAll} />
        {files.length > 0 && (
          <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0B0B0D]/60 text-[#92929E] border-b border-[#292932]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">File</th>
                  <th className="px-4 py-2.5 font-medium">Exact size</th>
                  <th className="px-4 py-2.5 font-medium">Signature</th>
                  {PORTAL_LIMITS_MB.map((mb) => (
                    <th key={mb} className="px-3 py-2.5 font-medium font-mono">≤{mb}MB</th>
                  ))}
                  <th className="px-4 py-2.5 font-medium">SHA-256 (prefix)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#292932] font-mono tabular-nums">
                {files.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-2.5 font-sans text-[#F4F4F5] max-w-[200px] truncate">{f.sanitizedName}</td>
                    <td className="px-4 py-2.5 text-[#F4F4F5]">{formatBytes(f.size)}</td>
                    <td className="px-4 py-2.5 font-sans text-[#92929E]">{f.signatureLabel}</td>
                    {PORTAL_LIMITS_MB.map((mb) => {
                      const ok = f.size <= mb * 1024 * 1024;
                      return (
                        <td key={mb} className={`px-3 py-2.5 ${ok ? 'text-[#B8F36B]' : 'text-[#F87171]'}`}>
                          {ok ? 'Pass' : 'Over'}
                        </td>
                      );
                    })}
                    <td className="px-4 py-2.5 text-[#6E6E7A]">
                      {hashes[f.id] ? `${hashes[f.id].slice(0, 14)}…` : '...'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // ZIP Extractor
  if (tool.workspace === 'student-zip-extract') {
    return (
      <div className="space-y-5">
        <FileWorkspace files={files} accept={tool.accept} multiple={false} onAddFiles={onAddFiles} onRemoveFile={onRemoveFile} onClearAll={() => { onClearAll(); setZipEntries([]); setZipObj(null); }} />
        {error && <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3.5 py-2.5">{error}</p>}
        {zipEntries.length > 0 && zipObj && (
          <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#292932] text-xs text-[#92929E] font-mono tabular-nums">
              {zipEntries.filter((e) => !e.dir).length} files inside archive
            </div>
            <ul className="divide-y divide-[#292932] max-h-[420px] overflow-auto">
              {zipEntries.filter((e) => !e.dir).map((entry) => (
                <li key={entry.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="text-[#F4F4F5] font-mono truncate">{entry.name}</p>
                    {entry.size > 0 && <p className="text-[#6E6E7A] font-mono tabular-nums">{formatBytes(entry.size)}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const zf = zipObj.file(entry.name);
                      if (!zf) return;
                      const blob = await zf.async('blob');
                      downloadBlob(blob, sanitizeFilename(entry.name.split('/').pop() || 'file'));
                    }}
                    className="inline-flex items-center gap-1.5 text-[#9B7BFF] hover:text-[#AD92FF] shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Extract
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // File-processing student tools (DOCX->PDF, PPTX->PDF, PDF->PPTX, PDF->DOC, ZIP create, OCR)
  return (
    <div className="space-y-6">
      <FileWorkspace
        files={files}
        accept={tool.accept}
        multiple={tool.multiple}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
      />

      {files.length > 0 && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-4">
          {tool.workspace === 'student-zip-create' && (
            <label className="block space-y-1.5 text-xs text-[#92929E] max-w-xs">
              <span>Compression level ({zipLevel})</span>
              <input type="range" min={0} max={9} value={zipLevel} onChange={(e) => setZipLevel(Number(e.target.value))} className="w-full accent-[#9B7BFF]" />
            </label>
          )}
          {error && <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3 py-2.5">{error}</p>}
          <div className="flex items-center gap-4">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleFileAction()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {processing ? status || 'Processing...' : `Run ${tool.name}`}
            </button>
            {processing && progress > 0 && (
              <span className="text-xs font-mono tabular-nums text-[#92929E]">{progress}%</span>
            )}
          </div>
        </div>
      )}

      {output && (
        <div className="space-y-4">
          <ResultPanel output={output} onReset={() => { setOutput(null); setOcrText(''); }} onHandoff={onHandoff} />
          {ocrText && (
            <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#292932]">
                <span className="text-xs font-medium text-[#92929E]">Recognized text</span>
                <button type="button" onClick={() => copyText(ocrText)} className="inline-flex items-center gap-1.5 text-xs text-[#9B7BFF] cursor-pointer">
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-[#F4F4F5] max-h-96 overflow-auto whitespace-pre-wrap leading-relaxed">
                {ocrText}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
