export type ToolCategory = 'pdf' | 'image' | 'student';

export type PdfSubgroup = 'organize' | 'optimize' | 'edit' | 'convert' | 'inspect';

export type ProcessingMode = 'local' | 'local-limited';

export type ToolWorkspaceType =
  | 'pdf-merge'
  | 'pdf-split'
  | 'pdf-extract'
  | 'pdf-delete'
  | 'pdf-reorder'
  | 'pdf-rotate'
  | 'pdf-resize'
  | 'pdf-duplicate'
  | 'pdf-reverse'
  | 'pdf-organize'
  | 'pdf-handout'
  | 'pdf-compress'
  | 'pdf-remove-meta'
  | 'pdf-optimize'
  | 'pdf-unlock'
  | 'pdf-inspect'
  | 'pdf-meta-edit'
  | 'pdf-add-text'
  | 'pdf-add-image'
  | 'pdf-watermark'
  | 'pdf-page-numbers'
  | 'pdf-bates'
  | 'pdf-sign'
  | 'pdf-redact'
  | 'pdf-crop'
  | 'pdf-headers'
  | 'images-to-pdf'
  | 'pdf-to-images'
  | 'pdf-to-text'
  | 'pdf-to-html'
  | 'img-compress'
  | 'img-resize'
  | 'img-convert'
  | 'img-crop'
  | 'img-rotate'
  | 'img-flip'
  | 'img-watermark'
  | 'img-metadata'
  | 'img-exif-remove'
  | 'img-batch'
  | 'img-dimensions'
  | 'img-signature-clean'
  | 'img-passport'
  | 'student-pptx-to-pdf'
  | 'student-pdf-to-pptx'
  | 'student-docx-to-pdf'
  | 'student-pdf-to-docx'
  | 'student-word-count'
  | 'student-case'
  | 'student-clean'
  | 'student-dedupe'
  | 'student-qr'
  | 'student-password'
  | 'student-size-check'
  | 'student-zip-create'
  | 'student-zip-extract'
  | 'student-ocr';

export interface ToolDefinition {
  id: string;
  name: string;
  shortDesc: string;
  description: string;
  category: ToolCategory;
  subgroup?: PdfSubgroup;
  icon: string;
  keywords: string[];
  accept: string;
  acceptedTypes: FileKind[];
  multiple: boolean;
  popular?: boolean;
  workspace: ToolWorkspaceType;
  processingMode: ProcessingMode;
  limitationNote?: string;
  defaultParams?: Record<string, string>;
  relatedIds: string[];
}

export type FileKind = 'pdf' | 'image' | 'heic' | 'docx' | 'pptx' | 'xlsx' | 'zip' | 'text' | 'unknown';

export interface WorkspaceFile {
  id: string;
  file: File;
  name: string;
  sanitizedName: string;
  extension: string;
  size: number;
  mime: string;
  detectedKind: FileKind;
  signatureLabel: string;
  previewUrl?: string;
}

export interface ProcessOutputFile {
  blob: Blob;
  filename: string;
  mime: string;
  size: number;
  originalSize?: number;
  summary?: string;
}

export type RouteState =
  | { view: 'home' }
  | { view: 'directory'; category: 'all' | ToolCategory }
  | { view: 'tool'; toolId: string }
  | { view: 'about' }
  | { view: 'privacy' }
  | { view: 'contact' };
