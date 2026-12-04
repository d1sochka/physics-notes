import { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BottomNav } from './components/BottomNav';
import { NoteEditor } from './components/NoteEditor';
import { NotesList } from './components/NotesList';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { useNotesStore } from './hooks/useNotesStore';
import { useTheme } from './hooks/useTheme';
import type { FilterScope } from './types/notes';
import { filterAndSortNotes } from './utils/notes';

export function App() {
  const store = useNotesStore();
  const { mode: themeMode, setMode: setThemeMode, cycleTheme } = useTheme();

  const [scope, setScope] = useState<FilterScope>({ type: 'all' });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [mobileEditing, setMobileEditing] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const uiStateRef = useRef({
    settingsOpen,
    mobileSidebarOpen,
    mobileEditing,
    triggerSync: store.triggerSync,
  });
  uiStateRef.current = {
    settingsOpen,
    mobileSidebarOpen,
    mobileEditing,
    triggerSync: store.triggerSync,
  };

  // Native Android hardware back button & resume sync
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const backPromise = CapApp.addListener('backButton', () => {
      const state = uiStateRef.current;
      if (state.settingsOpen) {
        setSettingsOpen(false);
      } else if (state.mobileSidebarOpen) {
        setMobileSidebarOpen(false);
      } else if (state.mobileEditing) {
        setMobileEditing(false);
      } else {
        void CapApp.exitApp();
      }
    });

    const statePromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void uiStateRef.current.triggerSync();
      }
    });

    return () => {
      void backPromise.then((h) => h.remove());
      void statePromise.then((h) => h.remove());
    };
  }, []);

  const visibleNotes = useMemo(
    () => filterAndSortNotes(store.notes, scope, searchQuery),
    [store.notes, scope, searchQuery],
  );

  // Auto-select first note on desktop if current selection is missing
  useEffect(() => {
    if (store.loading) return;
    if (selectedNoteId && visibleNotes.some((n) => n.id === selectedNoteId)) {
      return;
    }
    setSelectedNoteId(visibleNotes[0]?.id ?? null);
  }, [store.loading, visibleNotes, selectedNoteId]);

  const activeNote = useMemo(
    () => store.notes.find((n) => n.id === selectedNoteId && n.deletedAt === null) ?? null,
    [store.notes, selectedNoteId],
  );

  const handleCreateNote = async () => {
    const defaultFolderId = scope.type === 'folder' ? scope.folderId : null;
    const created = await store.createNote(defaultFolderId);
    setSelectedNoteId(created.id);
    setMobileEditing(true);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        void handleCreateNote();
      } else if (e.key === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleSyncBadgeClick = () => {
    if (store.supabaseConfig && store.user) {
      void store.triggerSync();
    } else {
      setSettingsOpen(true);
    }
  };

  if (store.loading) {
    return (
      <div className="empty-state" style={{ height: '100%' }}>
        <span>Загрузка заметок...</span>
      </div>
    );
  }

  return (
    <div className={`app-shell ${mobileEditing ? 'mobile-editing' : ''}`}>
      <Sidebar
        notes={store.notes}
        folders={store.folders}
        scope={scope}
        themeMode={themeMode}
        syncStatus={store.syncStatus}
        userEmail={store.user?.email ?? null}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectScope={(nextScope) => {
          setScope(nextScope);
          setMobileEditing(false);
        }}
        onCreateFolder={async (name) => {
          await store.createFolder(name);
        }}
        onRenameFolder={store.renameFolder}
        onDeleteFolder={store.deleteFolder}
        onCycleTheme={cycleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <NotesList
        notes={visibleNotes}
        folders={store.folders}
        scope={scope}
        selectedNoteId={selectedNoteId}
        searchQuery={searchQuery}
        searchInputRef={searchInputRef}
        syncStatus={store.syncStatus}
        isAuthenticated={Boolean(store.user)}
        onSearchChange={setSearchQuery}
        onSelectNote={(id) => {
          setSelectedNoteId(id);
          setMobileEditing(true);
        }}
        onCreateNote={() => void handleCreateNote()}
        onSyncClick={handleSyncBadgeClick}
        onOpenAuth={() => setSettingsOpen(true)}
      />

      <NoteEditor
        note={activeNote}
        folders={store.folders}
        syncStatus={store.syncStatus}
        syncError={store.syncError}
        isAuthenticated={Boolean(store.user)}
        onBackMobile={() => setMobileEditing(false)}
        onUpdateNote={(id, patch) => void store.updateNote(id, patch)}
        onSaveNote={store.triggerSync}
        onDeleteNote={(id) => {
          void store.deleteNote(id);
          setMobileEditing(false);
        }}
        onTogglePin={(id) => void store.togglePinNote(id)}
        onSelectTag={(tag) => {
          setScope({ type: 'tag', tag });
          setMobileEditing(false);
        }}
        onSyncClick={handleSyncBadgeClick}
        onOpenAuth={() => setSettingsOpen(true)}
      />

      <BottomNav
        scope={scope}
        sidebarOpen={mobileSidebarOpen}
        settingsOpen={settingsOpen}
        syncStatus={store.syncStatus}
        onSelectAll={() => {
          setScope({ type: 'all' });
          setMobileSidebarOpen(false);
          setSettingsOpen(false);
        }}
        onToggleFolders={() => {
          setSettingsOpen(false);
          setMobileSidebarOpen((prev) => !prev);
        }}
        onSelectPinned={() => {
          setScope({ type: 'pinned' });
          setMobileSidebarOpen(false);
          setSettingsOpen(false);
        }}
        onOpenSettings={() => {
          setMobileSidebarOpen(false);
          setSettingsOpen(true);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        config={store.supabaseConfig}
        user={store.user}
        syncStatus={store.syncStatus}
        syncError={store.syncError}
        lastSyncedAt={store.lastSyncedAt}
        themeMode={themeMode}
        onChangeTheme={setThemeMode}
        onClose={() => setSettingsOpen(false)}
        onSaveConfig={store.configureSupabase}
        onDisconnectConfig={store.disconnectSupabase}
        onSignIn={store.signIn}
        onSignUp={store.signUp}
        onVerifyConfirmation={store.verifyEmailConfirmation}
        onResendConfirmation={store.resendConfirmation}
        onSignOut={store.signOut}
        onTriggerSync={store.triggerSync}
      />
    </div>
  );
}

export default App;
