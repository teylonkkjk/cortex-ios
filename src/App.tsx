import { useEffect, useState } from 'react';
import {
  Calendar,
  FilePlus2,
  FileText,
  Lock,
  Menu,
  MoreHorizontal,
  Network,
  Search,
  Settings,
  Table2,
  Undo2,
} from 'lucide-react';
import { DailyNotesView } from './features/daily/DailyNotesView';
import { DatabaseView } from './features/database/DatabaseView';
import { BlockEditor } from './features/editor/BlockEditor';
import { GraphView } from './features/graph/GraphView';
import { CommandSheet } from './features/search/CommandSheet';
import { PinLockScreen } from './features/security/PinLockScreen';
import { SettingsSheet } from './features/settings/SettingsSheet';
import { VaultDrawer } from './features/sidebar/VaultDrawer';
import { CortexProvider, useCortex } from './state/CortexContext';
import { useVisualViewport } from './state/useVisualViewport';
import { Toast } from './ui/Toast';

function CortexShell() {
  useVisualViewport();
  const { vault, activePage, locked, canUndo, undo, lockNow, dispatch } = useCortex();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pageActionsOpen, setPageActionsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
          undo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo]);

  if (locked) {
    return <PinLockScreen />;
  }

  return (
    <div className="cortex-shell">
      <header className="cortex-topbar">
        <div className="cortex-topbar-left">
          {!vault.settings.focusMode && (
            <button
              type="button"
              className="icon-btn"
              title="Abrir painel de notas"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} />
            </button>
          )}
          <button
            type="button"
            className="cortex-brand-pill"
            onClick={() => setCommandOpen(true)}
          >
            <span>{activePage?.icon || '🧠'}</span>
            <span>{activePage?.title || 'Cortex'}</span>
          </button>
        </div>

        <div className="cortex-topbar-right">
          {canUndo && (
            <button
              type="button"
              className="icon-btn"
              title="Desfazer"
              onClick={undo}
            >
              <Undo2 size={18} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            title="Busca rápida (⌘K)"
            onClick={() => setCommandOpen(true)}
          >
            <Search size={18} />
          </button>
          <button
            type="button"
            className="icon-btn accent"
            title="Nova nota"
            onClick={() => dispatch({ type: 'CREATE_PAGE' })}
          >
            <FilePlus2 size={18} />
          </button>
          {vault.activeTab === 'notes' && activePage && (
            <button
              type="button"
              className="icon-btn"
              title="Opções da nota"
              onClick={() => setPageActionsOpen(true)}
            >
              <MoreHorizontal size={19} />
            </button>
          )}
          {vault.settings.pinEnabled && (
            <button
              type="button"
              className="icon-btn"
              title="Bloquear Vault"
              onClick={lockNow}
            >
              <Lock size={17} />
            </button>
          )}
          <button
            type="button"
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
          <VaultDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
        )}

        <main className="cortex-main">
          {vault.activeTab === 'notes' && activePage && (
            <BlockEditor
              page={activePage}
              actionsOpen={pageActionsOpen}
              onOpenActions={() => setPageActionsOpen(true)}
              onCloseActions={() => setPageActionsOpen(false)}
            />
          )}

          {vault.activeTab === 'database' && <DatabaseView />}

          {vault.activeTab === 'graph' && <GraphView />}

          {vault.activeTab === 'daily' && <DailyNotesView />}
        </main>
      </div>

      {!vault.settings.focusMode && (
        <nav className="cortex-bottom-nav">
          <button
            type="button"
            className={`bottom-tab-btn ${vault.activeTab === 'notes' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'notes' })}
          >
            <FileText size={18} />
            <span>Notas</span>
          </button>
          <button
            type="button"
            className={`bottom-tab-btn ${vault.activeTab === 'database' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'database' })}
          >
            <Table2 size={18} />
            <span>Bases</span>
          </button>
          <button
            type="button"
            className={`bottom-tab-btn ${vault.activeTab === 'graph' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'graph' })}
          >
            <Network size={18} />
            <span>Grafo</span>
          </button>
          <button
            type="button"
            className={`bottom-tab-btn ${vault.activeTab === 'daily' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'daily' })}
          >
            <Calendar size={18} />
            <span>Diário</span>
          </button>
        </nav>
      )}

      <CommandSheet open={commandOpen} onClose={() => setCommandOpen(false)} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toast />
    </div>
  );
}

export function App() {
  return (
    <CortexProvider>
      <CortexShell />
    </CortexProvider>
  );
}

export default App;
