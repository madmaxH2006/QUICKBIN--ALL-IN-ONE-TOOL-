export interface TextMetrics {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingTimeMin: number;
}

export function computeTextMetrics(text: string): TextMetrics {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
  const lines = text.length === 0 ? 0 : text.split(/\r?\n/).length;
  const readingTimeMin = words === 0 ? 0 : Math.max(1, Math.ceil(words / 225));
  return { words, characters, charactersNoSpaces, sentences, paragraphs, lines, readingTimeMin };
}

export function convertTextCase(
  text: string,
  mode: 'upper' | 'lower' | 'title' | 'sentence' | 'camel' | 'snake' | 'kebab'
): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
    case 'camel':
      return text
        .trim()
        .split(/[\s_\-]+/)
        .filter(Boolean)
        .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
        .join('');
    case 'snake':
      return text
        .trim()
        .replace(/([a-z])([A-Z])/g, '$1_$2')
        .replace(/[\s\-]+/g, '_')
        .toLowerCase();
    case 'kebab':
      return text
        .trim()
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .replace(/[\s_]+/g, '-')
        .toLowerCase();
  }
}

export function cleanTextContent(
  text: string,
  options: {
    collapseSpaces: boolean;
    trimLines: boolean;
    removeBlankLines: boolean;
    unwrapPdfLines: boolean;
  }
): string {
  let out = text.replace(/\r\n/g, '\n');
  if (options.unwrapPdfLines) {
    out = out.replace(/([^\n.!?])\n(?=[a-z0-9])/g, '$1 ');
  }
  const lines = out.split('\n').map((line) => {
    let next = options.collapseSpaces ? line.replace(/[ \t]+/g, ' ') : line;
    if (options.trimLines) next = next.trim();
    return next;
  });
  return (options.removeBlankLines ? lines.filter((l) => l.length > 0) : lines).join('\n');
}

export function deduplicateLines(
  text: string,
  options: { caseSensitive: boolean; trim: boolean; sort: 'none' | 'asc' | 'desc'; dropEmpty: boolean }
): { output: string; removedCount: number; originalCount: number; uniqueCount: number } {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const seen = new Set<string>();
  const kept: string[] = [];

  for (const raw of lines) {
    const val = options.trim ? raw.trim() : raw;
    if (options.dropEmpty && val.length === 0) continue;
    const key = options.caseSensitive ? val : val.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(val);
    }
  }

  if (options.sort === 'asc') kept.sort((a, b) => a.localeCompare(b));
  if (options.sort === 'desc') kept.sort((a, b) => b.localeCompare(a));

  return {
    output: kept.join('\n'),
    originalCount: lines.length,
    uniqueCount: kept.length,
    removedCount: Math.max(0, lines.length - kept.length),
  };
}
