import { useCallback, useEffect, useState } from 'react';
import { CommandSearch } from './components/CommandSearch';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { UnlockAnnouncementPopup } from './components/UnlockAnnouncementPopup';
import { TOOL_BY_ID } from './data/tools';
import { revokeWorkspaceFiles } from './lib/fileUtils';
import { loadFavorites, loadRecentTools, recordRecentTool, toggleFavoriteTool } from './lib/storage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { HomePage } from './pages/HomePage';
import { ToolRouter } from './pages/ToolRouter';
import type { RouteState, ToolCategory, WorkspaceFile } from './types';

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash || hash === 'home') return { view: 'home' };
  if (hash === 'about') return { view: 'about' };
  if (hash === 'privacy') return { view: 'privacy' };
  if (hash === 'contact') return { view: 'contact' };
  if (hash === 'tools') return { view: 'directory', category: 'all' };
  if (hash.startsWith('category/')) {
    const cat = hash.slice('category/'.length) as 'all' | ToolCategory;
    if (['all', 'pdf', 'image', 'student'].includes(cat)) {
      return { view: 'directory', category: cat };
    }
  }
  if (hash.startsWith('tool/')) {
    const id = hash.slice('tool/'.length);
    if (TOOL_BY_ID[id]) return { view: 'tool', toolId: id };
  }
  return { view: 'home' };
}

function toHash(route: RouteState): string {
  switch (route.view) {
    case 'home':
      return '#/home';
    case 'about':
      return '#/about';
    case 'privacy':
      return '#/privacy';
    case 'contact':
      return '#/contact';
    case 'directory':
      return route.category === 'all' ? '#/tools' : `#/category/${route.category}`;
    case 'tool':
      return `#/tool/${route.toolId}`;
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const [searchOpen, setSearchOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentTools());
  const [workspaceFiles, setWorkspaceFiles] = useState<WorkspaceFile[]>([]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Global Cmd+K / Ctrl+K shortcut for instant search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = useCallback((next: RouteState, preserveFiles = false) => {
    setRoute(next);
    const nextHash = toHash(next);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    if (!preserveFiles) {
      setWorkspaceFiles((prev) => {
        revokeWorkspaceFiles(prev);
        return [];
      });
    }
    if (next.view === 'tool') {
      setRecentIds(recordRecentTool(next.toolId));
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openTool = useCallback(
    (toolId: string) => {
      navigate({ view: 'tool', toolId }, false);
    },
    [navigate]
  );

  const launchToolWithFiles = useCallback(
    (toolId: string, files: WorkspaceFile[]) => {
      setWorkspaceFiles((prev) => {
        revokeWorkspaceFiles(prev);
        return files;
      });
      navigate({ view: 'tool', toolId }, true);
    },
    [navigate]
  );

  const handleToggleFavorite = useCallback((toolId: string) => {
    setFavorites(toggleFavoriteTool(toolId));
  }, []);

  const handleAddFiles = useCallback(
    (next: WorkspaceFile[]) => {
      const currentTool = route.view === 'tool' ? TOOL_BY_ID[route.toolId] : null;
      const allowMulti = currentTool?.multiple ?? true;
      setWorkspaceFiles((prev) => {
        if (!allowMulti) {
          revokeWorkspaceFiles(prev);
          return next.slice(0, 1);
        }
        return [...prev, ...next];
      });
    },
    [route]
  );

  const handleRemoveFile = useCallback((id: string) => {
    setWorkspaceFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) revokeWorkspaceFiles([target]);
      return prev.filter((f) => f.id !== id);
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setWorkspaceFiles((prev) => {
      revokeWorkspaceFiles(prev);
      return [];
    });
  }, []);

  const handleReorderFiles = useCallback((from: number, to: number) => {
    setWorkspaceFiles((prev) => {
      if (from === to || to < 0 || to >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#F4F4F5]">
      <Navbar route={route} onNavigate={navigate} onOpenSearch={() => setSearchOpen(true)} />

      <main className="flex-1">
        {route.view === 'home' && (
          <HomePage
            favorites={favorites}
            recentIds={recentIds}
            onNavigate={navigate}
            onOpenTool={openTool}
            onLaunchWithFiles={launchToolWithFiles}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {route.view === 'directory' && (
          <DirectoryPage
            category={route.category}
            favorites={favorites}
            onCategoryChange={(cat) => navigate({ view: 'directory', category: cat })}
            onOpenTool={openTool}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {route.view === 'tool' && (
          <ToolRouter
            toolId={route.toolId}
            files={workspaceFiles}
            isFavorite={favorites.includes(route.toolId)}
            onToggleFavorite={handleToggleFavorite}
            onNavigate={navigate}
            onAddFiles={handleAddFiles}
            onRemoveFile={handleRemoveFile}
            onClearAll={handleClearAll}
            onReorderFiles={handleReorderFiles}
            onHandoff={launchToolWithFiles}
          />
        )}

        {(route.view === 'about' || route.view === 'privacy') && (
          <AboutPage mode={route.view} onNavigate={navigate} />
        )}

        {route.view === 'contact' && <ContactPage onNavigate={navigate} />}
      </main>

      <Footer onNavigate={navigate} />

      <CommandSearch
        open={searchOpen}
        recentIds={recentIds}
        onClose={() => setSearchOpen(false)}
        onSelectTool={openTool}
      />

      <UnlockAnnouncementPopup
        hidden={route.view === 'tool' && route.toolId === 'unlock-pdf'}
        onOpenUnlock={() => openTool('unlock-pdf')}
      />

      <OfflineIndicator />
    </div>
  );
}
