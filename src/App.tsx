import { useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { BottomNav } from './components/BottomNav';
import { DevicesPage } from './components/DevicesPage';
import { MenuPage } from './components/MenuPage';
import { MobileTopBar } from './components/MobileTopBar';
import { NoteEditor } from './components/NoteEditor';
import { NotesList } from './components/NotesList';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { StatsPage } from './components/StatsPage';
import { TasksPage } from './components/TasksPage';
import { useDevicesStore } from './hooks/useDevicesStore';
import { useNotesStore } from './hooks/useNotesStore';
import { useTheme } from './hooks/useTheme';
import type { FilterScope } from './types/notes';
import { filterAndSortNotes } from './utils/notes';

type AppPage = 'notes' | 'menu' | 'tasks' | 'devices' | 'stats';

export function App() {
  const store = useNotesStore();
  const devicesStore = useDevicesStore();
  const { mode: themeMode, setMode: setThemeMode, cycleTheme } = useTheme();

  const [scope, setScope] = useState<FilterScope>({ type: 'all' });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<AppPage>('notes');
  const [mobileEditing, setMobileEditing] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const uiStateRef = useRef({
    settingsOpen,
    mobileSidebarOpen,
    mobileEditing,
    activePage,
    triggerSync: store.triggerSync,
  });
  uiStateRef.current = {
    settingsOpen,
    mobileSidebarOpen,
    mobileEditing,
    activePage,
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
      } else if (
        state.activePage === 'devices' ||
        state.activePage === 'stats' ||
        state.activePage === 'tasks'
      ) {
        setActivePage('menu');
      } else if (state.activePage === 'notes' && state.mobileEditing) {
        setMobileEditing(false);
      } else if (state.activePage === 'menu') {
        setActivePage('notes');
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
    setActivePage('notes');
    setMobileEditing(true);
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActivePage('notes');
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

  const activeTasks = useMemo(
    () => store.tasks.filter((t) => t.deletedAt === null),
    [store.tasks],
  );

  const activeTasksCount = useMemo(
    () => activeTasks.filter((t) => !t.completed).length,
    [activeTasks],
  );

  const sidebarSection: 'notes' | 'tasks' | 'devices' | 'stats' =
    activePage === 'tasks'
      ? 'tasks'
      : activePage === 'devices'
        ? 'devices'
        : activePage === 'stats'
          ? 'stats'
          : 'notes';

  const shellClasses = [
    'app-shell',
    mobileEditing && activePage === 'notes' ? 'mobile-editing' : '',
    activePage !== 'notes' ? `page-${activePage}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClasses}>
      <MobileTopBar
        syncStatus={store.syncStatus}
        syncError={store.syncError}
        isAuthenticated={Boolean(store.user)}
        userEmail={store.user?.email ?? null}
        onSyncClick={handleSyncBadgeClick}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleSidebar={() => setMobileSidebarOpen((prev) => !prev)}
      />

      <Sidebar
        notes={store.notes}
        folders={store.folders}
        scope={scope}
        activeSection={sidebarSection}
        activeTasksCount={activeTasksCount}
        themeMode={themeMode}
        syncStatus={store.syncStatus}
        userEmail={store.user?.email ?? null}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectScope={(nextScope) => {
          setScope(nextScope);
          setActivePage('notes');
          setMobileEditing(false);
        }}
        onOpenTasks={() => setActivePage('tasks')}
        onOpenDevices={() => setActivePage('devices')}
        onOpenStats={() => setActivePage('stats')}
        onCreateFolder={async (name) => {
          await store.createFolder(name);
        }}
        onRenameFolder={store.renameFolder}
        onDeleteFolder={store.deleteFolder}
        onCycleTheme={cycleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {activePage === 'menu' && (
        <MenuPage
          searchQuery={searchQuery}
          activeTasksCount={activeTasksCount}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (q.trim()) {
              setActivePage('notes');
              setMobileEditing(false);
            }
          }}
          onOpenTasks={() => setActivePage('tasks')}
          onOpenDevices={() => setActivePage('devices')}
          onOpenStats={() => setActivePage('stats')}
          onOpenFolders={() => setMobileSidebarOpen(true)}
        />
      )}

      {activePage === 'tasks' && (
        <TasksPage
          tasks={activeTasks}
          onAddTask={(title, opts) => void store.addTask(title, opts)}
          onToggleTask={(id) => void store.toggleTask(id)}
          onUpdateTask={(id, patch) => void store.updateTask(id, patch)}
          onDeleteTask={(id) => void store.deleteTask(id)}
          onClearCompleted={() => void store.clearCompleted()}
        />
      )}

      {activePage === 'devices' && (
        <DevicesPage
          devices={devicesStore.devices}
          logs={devicesStore.logs}
          onConnectDevice={devicesStore.connectDevice}
          onRefreshDevice={devicesStore.pingAndUpdate}
          onUpdateDevice={devicesStore.updateDevice}
          onRemoveDevice={devicesStore.removeDevice}
          onPowerOn={devicesStore.powerOnDevice}
          onSendAction={devicesStore.sendAction}
          onSaveTimer={devicesStore.saveShutdownTimer}
          onClearTimer={devicesStore.clearShutdownTimer}
        />
      )}

      {activePage === 'stats' && (
        <StatsPage
          notes={store.notes}
          folders={store.folders}
          devices={devicesStore.devices}
          onBack={() => setActivePage('menu')}
        />
      )}

      {activePage === 'notes' && (
        <>
          <NotesList
            notes={visibleNotes}
            folders={store.folders}
            scope={scope}
            selectedNoteId={selectedNoteId}
            searchQuery={searchQuery}
            searchInputRef={searchInputRef}
            onSearchChange={setSearchQuery}
            onSelectNote={(id) => {
              setSelectedNoteId(id);
              setMobileEditing(true);
            }}
            onCreateNote={() => void handleCreateNote()}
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
        </>
      )}

      <BottomNav
        activeTab={activePage === 'notes' ? 'notes' : 'menu'}
        settingsOpen={settingsOpen}
        onSelectMenu={() => {
          setSettingsOpen(false);
          setMobileSidebarOpen(false);
          setActivePage('menu');
        }}
        onSelectNotes={() => {
          setSettingsOpen(false);
          setMobileSidebarOpen(false);
          setActivePage('notes');
          setMobileEditing(false);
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
