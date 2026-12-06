import { useEffect, useState } from 'react';
import {
  Calendar,
  FilePlus2,
  FileText,
  Lock,
  Menu,
  Network,
  Search,
  Settings,
  Table2,
} from 'lucide-react';
import { BlockEditor } from './components/BlockEditor';
import { CommandPalette } from './components/CommandPalette';
import { DailyNotesView } from './components/DailyNotesView';
import { DatabaseView } from './components/DatabaseView';
import { GraphView } from './components/GraphView';
import { PinLockScreen } from './components/PinLockScreen';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { useCortexStore } from './core/useCortexStore';

export function App() {
  const {
    vault,
    locked,
    activePage,
    setActiveTab,
    selectPage,
    createPage,
    openOrCreateByTitle,
    openOrCreateDailyNote,
    updatePage,
    deletePage,
    importMarkdownFiles,
    selectCollection,
    createCollection,
    addRecord,
    updateRecord,
    deleteRecord,
    updateSettings,
    setPinCode,
    tryUnlock,
    lockNow,
    restoreVaultFromJson,
    resetStarterVault,
  } = useCortexStore();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (locked) {
    return <PinLockScreen onUnlock={tryUnlock} />;
  }

  return (
    <div className="cortex-shell">
      <header className="cortex-topbar">
        <div className="cortex-topbar-left">
          {!vault.settings.focusMode && (
            <button
              className="icon-btn"
              title="Abrir painel de notas"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={19} />
            </button>
          )}
          <button
            className="cortex-brand-pill"
            onClick={() => setCommandOpen(true)}
          >
            <span>{activePage?.icon || '🧠'}</span>
            <span>{activePage?.title || 'Cortex'}</span>
          </button>
        </div>

        <div className="cortex-topbar-right">
          <button
            className="icon-btn"
            title="Busca rápida (⌘K)"
            onClick={() => setCommandOpen(true)}
          >
            <Search size={18} />
          </button>
          <button
            className="icon-btn accent"
            title="Nova nota"
            onClick={() => createPage()}
          >
            <FilePlus2 size={17} />
          </button>
          {vault.settings.pinEnabled && (
            <button className="icon-btn" title="Bloquear Vault" onClick={lockNow}>
              <Lock size={17} />
            </button>
          )}
          <button
            className="icon-btn"
            title="Ajustes"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      <div className="cortex-workspace">
        {!vault.settings.focusMode && (
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            pages={vault.pages}
            activePageId={vault.activePageId}
            onSelectPage={selectPage}
            onCreatePage={createPage}
            onDeletePage={deletePage}
          />
        )}

        <main className="cortex-main">
          {vault.activeTab === 'notes' && activePage && (
            <BlockEditor
              page={activePage}
              allPages={vault.pages}
              focusMode={vault.settings.focusMode}
              onToggleFocusMode={() =>
                updateSettings({ focusMode: !vault.settings.focusMode })
              }
              onUpdatePage={updatePage}
              onOpenWikilink={openOrCreateByTitle}
              onSelectPage={selectPage}
            />
          )}

          {vault.activeTab === 'database' && (
            <DatabaseView
              collections={vault.collections}
              activeCollectionId={vault.activeCollectionId}
              records={vault.records}
              pages={vault.pages}
              onSelectCollection={selectCollection}
              onCreateCollection={createCollection}
              onAddRecord={addRecord}
              onUpdateRecord={updateRecord}
              onDeleteRecord={deleteRecord}
              onSelectPage={selectPage}
            />
          )}

          {vault.activeTab === 'graph' && (
            <GraphView
              pages={vault.pages}
              activePageId={vault.activePageId}
              accentColor={vault.settings.accentColor}
              onSelectPage={selectPage}
            />
          )}

          {vault.activeTab === 'daily' && (
            <DailyNotesView
              pages={vault.pages}
              onOpenDaily={openOrCreateDailyNote}
              onSelectPage={selectPage}
            />
          )}
        </main>
      </div>

      <nav className="cortex-bottom-nav">
        <button
          className={`bottom-tab-btn ${vault.activeTab === 'notes' ? 'active' : ''}`}
          onClick={() => setActiveTab('notes')}
        >
          <FileText size={18} />
          <span>Notas</span>
        </button>
        <button
          className={`bottom-tab-btn ${vault.activeTab === 'database' ? 'active' : ''}`}
          onClick={() => setActiveTab('database')}
        >
          <Table2 size={18} />
          <span>Bases</span>
        </button>
        <button
          className={`bottom-tab-btn ${vault.activeTab === 'graph' ? 'active' : ''}`}
          onClick={() => setActiveTab('graph')}
        >
          <Network size={18} />
          <span>Grafo</span>
        </button>
        <button
          className={`bottom-tab-btn ${vault.activeTab === 'daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('daily')}
        >
          <Calendar size={18} />
          <span>Diário</span>
        </button>
      </nav>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        pages={vault.pages}
        onSelectPage={selectPage}
        onCreatePage={(title) => createPage({ title })}
        onSwitchTab={setActiveTab}
        onOpenDaily={() => openOrCreateDailyNote()}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        vault={vault}
        onUpdateSettings={updateSettings}
        onSetPin={setPinCode}
        onImportMarkdown={importMarkdownFiles}
        onRestoreJson={restoreVaultFromJson}
        onResetVault={resetStarterVault}
      />
    </div>
  );
}

export default App;
