import { useEffect, useState } from 'react';
import {
  Command,
  Github,
  Languages,
  Menu,
  Moon,
  Sun,
} from 'lucide-react';
import { EditorWorkspace } from '@/features/editor/EditorWorkspace';
import { CommandPalette } from '@/features/library/CommandPalette';
import { Sidebar } from '@/features/library/Sidebar';
import { PrintModal } from '@/features/print/PrintModal';
import { SetlistsWorkspace } from '@/features/setlists/SetlistsWorkspace';
import { SharedBannerView } from '@/features/share/SharedBannerView';
import { ShareModal } from '@/features/share/ShareModal';
import { AudioToolsModal } from '@/features/stage/AudioToolsModal';
import { StageMode } from '@/features/stage/StageMode';
import { useChordPadStore } from '@/store/useChordPadStore';

export function App() {
  const {
    initialized,
    init,
    activeView,
    sharedPayload,
    settings,
    updateSettings,
    setCommandPaletteOpen,
    toastMessage,
  } = useChordPadStore();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    void init();
  }, [init]);

  // Global Cmd/Ctrl+K command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandPaletteOpen]);

  const toggleTheme = () => {
    const next = settings.theme === 'dark' ? 'light' : 'dark';
    void updateSettings({ theme: next });
  };

  const toggleLocale = () => {
    const next = settings.locale === 'pt-BR' ? 'en' : 'pt-BR';
    void updateSettings({ locale: next });
  };

  if (!initialized) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--cp-bg)] text-sm text-[var(--cp-muted)]">
        ChordPad…
      </div>
    );
  }

  return (
    <>
      <div className="no-print flex h-dvh w-full overflow-hidden bg-[var(--cp-bg)] text-[var(--cp-text)]">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Minimal global top utility bar */}
          <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--cp-border)] bg-[var(--cp-surface)] px-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open library menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] lg:hidden"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--cp-border)] bg-[var(--cp-bg)] px-2.5 py-1 text-xs text-[var(--cp-muted)] hover:text-[var(--cp-text)]"
              >
                <Command className="h-3 w-3" />
                <span className="hidden sm:inline">Quick Jump</span>
                <kbd className="rounded bg-[var(--cp-surface-2)] px-1 font-mono text-[10px]">
                  Ctrl K
                </kbd>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleLocale}
                title="Switch language (PT-BR / EN)"
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{settings.locale === 'pt-BR' ? 'PT' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <a
                href="https://github.com/isaquegozzi/chordpad"
                target="_blank"
                rel="noreferrer"
                aria-label="ChordPad on GitHub"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)]"
              >
                <Github className="h-4 w-4" />
              </a>
            </div>
          </header>

          {/* Main Workspace */}
          {sharedPayload ? (
            <SharedBannerView />
          ) : activeView === 'setlists' ? (
            <SetlistsWorkspace />
          ) : (
            <EditorWorkspace />
          )}
        </div>
      </div>

      {/* Overlays & Modals */}
      <StageMode />
      <AudioToolsModal />
      <ShareModal />
      <PrintModal />
      <CommandPalette />

      {/* Toast notification */}
      {toastMessage && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] px-4 py-2.5 text-xs font-medium text-[var(--cp-text)] shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}
export default App;
