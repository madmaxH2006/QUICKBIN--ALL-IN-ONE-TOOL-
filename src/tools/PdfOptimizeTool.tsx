import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { FileWorkspace } from '../components/FileWorkspace';
import { ResultPanel } from '../components/ResultPanel';
import {
  optimizePdfStructure,
  readPdfMetadata,
  removePdfMetadata,
  suggestPdfFilename,
  updatePdfMetadata,
  type PdfMetadataInfo,
} from '../lib/pdfEngine';
import { compressPdfRaster, inspectPdfStructure, type PdfInspectionDetails } from '../lib/pdfRender';
import {
  computeSha256Hex,
  formatBytes,
  formatPointsAsInches,
  formatPointsAsMm,
  humanizeError,
} from '../lib/fileUtils';
import type { ProcessOutputFile, ToolDefinition, WorkspaceFile } from '../types';

interface PdfOptimizeToolProps {
  tool: ToolDefinition;
  files: WorkspaceFile[];
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

export function PdfOptimizeTool({
  tool,
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onHandoff,
}: PdfOptimizeToolProps) {
  const [compressMode, setCompressMode] = useState<'lossless' | 'balanced' | 'strong'>('balanced');
  const [stripMeta, setStripMeta] = useState(true);
  const [meta, setMeta] = useState<PdfMetadataInfo | null>(null);
  const [structure, setStructure] = useState<PdfInspectionDetails | null>(null);
  const [sha256, setSha256] = useState('');
  const [editFields, setEditFields] = useState({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
  });
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ProcessOutputFile | null>(null);

  const file = files[0]?.file ?? null;

  useEffect(() => {
    setOutput(null);
    setError(null);
    setMeta(null);
    setStructure(null);
    setSha256('');
    if (!file) return;
    if (tool.workspace === 'pdf-inspect' || tool.workspace === 'pdf-meta-edit') {
      void (async () => {
        try {
          const [m, s, h] = await Promise.all([
            readPdfMetadata(file),
            inspectPdfStructure(file),
            computeSha256Hex(file),
          ]);
          setMeta(m);
          setStructure(s);
          setSha256(h);
          setEditFields({
            title: m.title,
            author: m.author,
            subject: m.subject,
            keywords: m.keywords,
            creator: m.creator,
          });
        } catch (err) {
          setError(humanizeError(err));
        }
      })();
    }
  }, [file, tool.workspace]);

  const handleRun = async () => {
    if (!file) return;
    setError(null);
    setOutput(null);
    setProcessing(true);
    setProgress(10);
    try {
      let blob: Blob;
      let suffix = 'optimized';
      let summary: string | undefined;

      if (tool.workspace === 'pdf-compress') {
        if (compressMode === 'lossless') {
          setStatus('Re-packing PDF object streams...');
          blob = await optimizePdfStructure(file, { stripMetadata: stripMeta });
          suffix = 'optimized';
          summary = 'Lossless stream optimization';
        } else {
          const preset =
            compressMode === 'strong'
              ? { scale: 1.05, quality: 0.48 }
              : { scale: 1.4, quality: 0.68 };
          blob = await compressPdfRaster(file, {
            ...preset,
            onProgress: (p, l) => {
              setProgress(p);
              setStatus(l);
            },
          });
          suffix = 'compressed';
          summary = compressMode === 'strong' ? 'Strong compression' : 'Balanced compression';
        }
      } else if (tool.workspace === 'pdf-remove-meta') {
        setStatus('Clearing metadata fields...');
        blob = await removePdfMetadata(file);
        suffix = 'clean';
        summary = 'Metadata stripped';
      } else if (tool.workspace === 'pdf-optimize') {
        setStatus('Optimizing PDF structure...');
        blob = await optimizePdfStructure(file, { stripMetadata: stripMeta });
        suffix = 'optimized';
      } else {
        setStatus('Updating document properties...');
        blob = await updatePdfMetadata(file, editFields);
        suffix = 'metadata';
        summary = 'Properties updated';
      }

      setOutput({
        blob,
        filename: suggestPdfFilename(file.name, suffix),
        mime: 'application/pdf',
        size: blob.size,
        originalSize: file.size,
        summary,
      });
    } catch (err) {
      setError(humanizeError(err));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileWorkspace
        files={files}
        accept={tool.accept}
        multiple={false}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
      />

      {error && (
        <p className="text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-md px-3.5 py-2.5">
          {error}
        </p>
      )}

      {/* Inspector View */}
      {file && tool.workspace === 'pdf-inspect' && meta && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'File size', value: formatBytes(file.size) },
              { label: 'Pages', value: String(meta.pageCount) },
              { label: 'PDF version', value: meta.pdfVersion },
              { label: 'Embedded fonts', value: String(structure?.fonts.length ?? 0) },
            ].map((stat) => (
              <div key={stat.label} className="p-4 rounded-lg bg-[#131318] border border-[#292932]">
                <p className="text-xs text-[#92929E]">{stat.label}</p>
                <p className="text-lg font-semibold font-mono tabular-nums text-[#F4F4F5] mt-1">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#292932] text-xs font-semibold text-[#F4F4F5]">
              Document metadata
            </div>
            <dl className="divide-y divide-[#292932] text-sm">
              {[
                ['Title', meta.title],
                ['Author', meta.author],
                ['Subject', meta.subject],
                ['Keywords', meta.keywords],
                ['Creator', meta.creator],
                ['Producer', meta.producer],
                ['Created', meta.creationDate],
                ['Modified', meta.modificationDate],
                ['SHA-256', sha256],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-1 sm:grid-cols-3 gap-1 px-4 py-2.5">
                  <dt className="text-xs text-[#92929E]">{k}</dt>
                  <dd className="sm:col-span-2 text-xs text-[#F4F4F5] font-mono break-all">
                    {v || '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {structure && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg bg-[#131318] border border-[#292932] p-4 space-y-2">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Structure flags</h3>
                <ul className="space-y-1.5 text-xs text-[#92929E]">
                  <li>Linearized (fast web view): {structure.isLinearized ? 'Yes' : 'No'}</li>
                  <li>Interactive forms (AcroForm): {structure.hasAcroForm ? 'Present' : 'None'}</li>
                  <li>Bookmarks / outline: {structure.hasOutline ? 'Present' : 'None'}</li>
                  <li>Encryption dictionary: {structure.hasEncryptedFlag ? 'Detected' : 'None'}</li>
                </ul>
              </div>
              <div className="rounded-lg bg-[#131318] border border-[#292932] p-4 space-y-2">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Detected fonts</h3>
                {structure.fonts.length > 0 ? (
                  <p className="text-xs font-mono text-[#92929E] leading-relaxed">
                    {structure.fonts.join(', ')}
                  </p>
                ) : (
                  <p className="text-xs text-[#6E6E7A]">No BaseFont references found in header scan.</p>
                )}
              </div>
            </div>
          )}

          <div className="rounded-lg bg-[#131318] border border-[#292932] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#292932] text-xs font-semibold text-[#F4F4F5]">
              Page dimensions (first 50 pages)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0B0B0D]/60 text-[#92929E] border-b border-[#292932]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Page</th>
                    <th className="px-4 py-2 font-medium">Points (pt)</th>
                    <th className="px-4 py-2 font-medium">Millimeters (mm)</th>
                    <th className="px-4 py-2 font-medium">Inches (in)</th>
                    <th className="px-4 py-2 font-medium">Rotation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#292932] font-mono tabular-nums text-[#F4F4F5]">
                  {meta.pageDimensions.slice(0, 50).map((d) => (
                    <tr key={d.page}>
                      <td className="px-4 py-2">{d.page}</td>
                      <td className="px-4 py-2">
                        {d.width} × {d.height}
                      </td>
                      <td className="px-4 py-2 text-[#92929E]">
                        {formatPointsAsMm(d.width)} × {formatPointsAsMm(d.height)}
                      </td>
                      <td className="px-4 py-2 text-[#92929E]">
                        {formatPointsAsInches(d.width)} × {formatPointsAsInches(d.height)}
                      </td>
                      <td className="px-4 py-2 text-[#92929E]">{d.rotation}°</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Action panel for compress / remove-meta / optimize / edit-meta */}
      {file && tool.workspace !== 'pdf-inspect' && !output && (
        <div className="rounded-lg bg-[#131318] border border-[#292932] p-5 space-y-5">
          {tool.workspace === 'pdf-compress' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'lossless' as const,
                    title: 'Lossless',
                    desc: 'Preserves sharp text and vectors; modest size reduction.',
                  },
                  {
                    id: 'balanced' as const,
                    title: 'Balanced',
                    desc: 'Best for scanned notes & assignment portals. Flattens text.',
                  },
                  {
                    id: 'strong' as const,
                    title: 'Strong',
                    desc: 'Smallest size for strict 1–2 MB limits. Lower image sharpness.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCompressMode(opt.id)}
                    className={`p-4 rounded-md border text-left transition-colors cursor-pointer ${
                      compressMode === opt.id
                        ? 'bg-[#191920] border-[#9B7BFF] text-[#F4F4F5]'
                        : 'bg-[#0B0B0D] border-[#292932] text-[#92929E] hover:border-[#393946]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#F4F4F5]">{opt.title}</p>
                    <p className="text-xs text-[#92929E] mt-1 leading-relaxed">{opt.desc}</p>
                  </button>
                ))}
              </div>
              {compressMode === 'lossless' && (
                <label className="flex items-center gap-2.5 text-sm text-[#F4F4F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stripMeta}
                    onChange={(e) => setStripMeta(e.target.checked)}
                    className="w-4 h-4 accent-[#9B7BFF]"
                  />
                  Strip document metadata fields
                </label>
              )}
            </div>
          )}

          {tool.workspace === 'pdf-optimize' && (
            <label className="flex items-center gap-2.5 text-sm text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={stripMeta}
                onChange={(e) => setStripMeta(e.target.checked)}
                className="w-4 h-4 accent-[#9B7BFF]"
              />
              Remove author, creator, and producer metadata
            </label>
          )}

          {tool.workspace === 'pdf-remove-meta' && (
            <p className="text-xs text-[#92929E] leading-relaxed">
              Clears Title, Author, Subject, Keywords, Creator, and Producer from the PDF info dictionary and rebuilds a clean document stream.
            </p>
          )}

          {tool.workspace === 'pdf-meta-edit' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(
                [
                  ['title', 'Title'],
                  ['author', 'Author'],
                  ['subject', 'Subject'],
                  ['creator', 'Creator application'],
                  ['keywords', 'Keywords (comma-separated)'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className={`space-y-1.5 text-xs text-[#92929E] ${key === 'keywords' ? 'sm:col-span-2' : ''}`}
                >
                  <span>{label}</span>
                  <input
                    type="text"
                    value={editFields[key]}
                    onChange={(e) => setEditFields((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full h-9 rounded-md bg-[#0B0B0D] border border-[#292932] px-3 text-sm text-[#F4F4F5]"
                  />
                </label>
              ))}
            </div>
          )}

          <div className="flex items-center gap-4 pt-1">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleRun()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-md bg-[#9B7BFF] hover:bg-[#AD92FF] disabled:opacity-50 text-[#0B0B0D] text-sm font-semibold transition-colors cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {processing ? status || 'Processing...' : `Run ${tool.name}`}
            </button>
            {processing && (
              <span className="text-xs font-mono tabular-nums text-[#92929E]">{progress}%</span>
            )}
          </div>
        </div>
      )}

      {output && (
        <ResultPanel
          output={output}
          onReset={() => setOutput(null)}
          onHandoff={onHandoff}
          nextActions={[
            { label: 'Inspect output', toolId: 'pdf-metadata-viewer' },
            { label: 'Check upload limit', toolId: 'file-size-checker' },
          ]}
        />
      )}
    </div>
  );
}
