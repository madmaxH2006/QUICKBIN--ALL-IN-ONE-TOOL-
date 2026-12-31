import { ToolLayout } from '../components/ToolLayout';
import { TOOL_BY_ID } from '../data/tools';
import { ImageTool } from '../tools/ImageTool';
import { PassportPhotoTool } from '../tools/PassportPhotoTool';
import { PasswordGeneratorTool } from '../tools/PasswordGeneratorTool';
import { PdfConvertTool } from '../tools/PdfConvertTool';
import { PdfEditTool } from '../tools/PdfEditTool';
import { PdfHandoutTool } from '../tools/PdfHandoutTool';
import { PdfOptimizeTool } from '../tools/PdfOptimizeTool';
import { PdfOrgTool } from '../tools/PdfOrgTool';
import { PdfUnlockTool } from '../tools/PdfUnlockTool';
import { SignatureCleanerTool } from '../tools/SignatureCleanerTool';
import { StudentTool } from '../tools/StudentTool';
import type { RouteState, WorkspaceFile } from '../types';

interface ToolRouterProps {
  toolId: string;
  files: WorkspaceFile[];
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onNavigate: (next: RouteState) => void;
  onAddFiles: (next: WorkspaceFile[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onReorderFiles: (from: number, to: number) => void;
  onHandoff: (toolId: string, files: WorkspaceFile[]) => void;
}

export function ToolRouter({
  toolId,
  files,
  isFavorite,
  onToggleFavorite,
  onNavigate,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onReorderFiles,
  onHandoff,
}: ToolRouterProps) {
  const tool = TOOL_BY_ID[toolId];
  if (!tool) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#F4F4F5]">Tool not found</h1>
        <p className="text-sm text-[#92929E]">
          The tool you opened does not exist in QUICKBIN.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ view: 'home' })}
          className="h-9 px-4 rounded-md bg-[#9B7BFF] text-[#0B0B0D] text-sm font-semibold cursor-pointer"
        >
          Go home
        </button>
      </div>
    );
  }

  const ws = tool.workspace;
  let body;

  if (
    [
      'pdf-merge',
      'pdf-split',
      'pdf-extract',
      'pdf-delete',
      'pdf-reorder',
      'pdf-rotate',
      'pdf-resize',
      'pdf-duplicate',
      'pdf-reverse',
      'pdf-organize',
    ].includes(ws)
  ) {
    body = (
      <PdfOrgTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onReorderFiles={onReorderFiles}
        onHandoff={onHandoff}
      />
    );
  } else if (
    ['pdf-compress', 'pdf-remove-meta', 'pdf-optimize', 'pdf-inspect', 'pdf-meta-edit'].includes(ws)
  ) {
    body = (
      <PdfOptimizeTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else if (
    [
      'pdf-add-text',
      'pdf-add-image',
      'pdf-watermark',
      'pdf-page-numbers',
      'pdf-bates',
      'pdf-sign',
      'pdf-redact',
      'pdf-crop',
      'pdf-headers',
    ].includes(ws)
  ) {
    body = (
      <PdfEditTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else if (['images-to-pdf', 'pdf-to-images', 'pdf-to-text', 'pdf-to-html'].includes(ws)) {
    body = (
      <PdfConvertTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onReorderFiles={onReorderFiles}
        onHandoff={onHandoff}
      />
    );
  } else if (ws === 'pdf-unlock') {
    body = (
      <PdfUnlockTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else if (ws === 'pdf-handout') {
    body = (
      <PdfHandoutTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else if (ws === 'img-signature-clean') {
    body = (
      <SignatureCleanerTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else if (ws === 'img-passport') {
    body = (
      <PassportPhotoTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else if (ws === 'student-password') {
    body = <PasswordGeneratorTool key={tool.id} />;
  } else if (ws.startsWith('img-')) {
    body = (
      <ImageTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  } else {
    body = (
      <StudentTool
        key={tool.id}
        tool={tool}
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onHandoff={onHandoff}
      />
    );
  }

  return (
    <ToolLayout
      tool={tool}
      isFavorite={isFavorite}
      onToggleFavorite={onToggleFavorite}
      onNavigate={onNavigate}
    >
      {body}
    </ToolLayout>
  );
}
