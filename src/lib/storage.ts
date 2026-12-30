const FAVORITES_KEY = 'quickbin:favorites:v1';
const RECENT_KEY = 'quickbin:recent:v1';
const MAX_RECENT = 8;

function safeReadArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function safeWriteArray(key: string, values: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Ignore quota or private mode restrictions
  }
}

export function loadFavorites(): string[] {
  return safeReadArray(FAVORITES_KEY);
}

export function toggleFavoriteTool(toolId: string): string[] {
  const current = loadFavorites();
  const next = current.includes(toolId)
    ? current.filter((id) => id !== toolId)
    : [toolId, ...current];
  safeWriteArray(FAVORITES_KEY, next);
  return next;
}

export function loadRecentTools(): string[] {
  return safeReadArray(RECENT_KEY);
}

export function recordRecentTool(toolId: string): string[] {
  const current = loadRecentTools();
  const next = [toolId, ...current.filter((id) => id !== toolId)].slice(0, MAX_RECENT);
  safeWriteArray(RECENT_KEY, next);
  return next;
}
