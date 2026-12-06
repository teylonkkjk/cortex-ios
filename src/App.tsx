import { useEffect, useState } from 'react';
import {
  Calendar,
  FilePlus2,
  FileText,
  Menu,
  MoreHorizontal,
  Network,
  Search,
  Settings,
  Table2,
} from 'lucide-react';
import { formatDateKey } from './domain/markdown';
import { DailyNotesView } from './features/daily/DailyNotesView';
import { DatabaseView } from './features/database/DatabaseView';
import { BlockEditor } from './features/editor/BlockEditor';
import { GraphView } from './features/graph/GraphView';
import { CommandSheet } from './features/search/CommandSheet';
import { PinLockScreen } from './features/security/PinLockScreen';
import { SettingsView } from './features/settings/SettingsView';
import { VaultDrawer } from './features/sidebar/VaultDrawer';
import { CortexProvider, useCortex } from './state/CortexContext';
import { useVisualViewport } from './state/useVisualViewport';
import { Toast } from './ui/Toast';

function CortexShell() {
  useVisualViewport();
  const { vault, activePage, locked, undo, dispatch } = useCortex();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [pageActionsOpen, setPageActionsOpen] = useState(false);
  const [dbNewItemSignal, setDbNewItemSignal] = useState(0);
  const [dbConfigSignal, setDbConfigSignal] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (
          document.activeElement?.tagName !== 'TEXTAREA' &&
          document.activeElement?.tagName !== 'INPUT'
        ) {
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

  const activeCollection =
    vault.collections.find((c) => c.id === vault.activeCollectionId) ??
    vault.collections[0];

  const headerIcon =
    vault.activeTab === 'notes'
      ? activePage?.icon || '🧠'
      : vault.activeTab === 'database'
        ? activeCollection?.icon || '🗂️'
        : vault.activeTab === 'graph'
          ? '🕸️'
          : vault.activeTab === 'daily'
            ? '📅'
            : '⚙️';

  const headerTitle =
    vault.activeTab === 'notes'
      ? activePage?.title || 'Cortex'
      : vault.activeTab === 'database'
        ? activeCollection?.title || 'Bases'
        : vault.activeTab === 'graph'
          ? 'Grafo de Conhecimento'
          : vault.activeTab === 'daily'
            ? 'Notas Diárias'
            : 'Ajustes';

  const handlePrimaryPlus = () => {
    if (vault.activeTab === 'database') {
      setDbNewItemSignal((n) => n + 1);
    } else if (vault.activeTab === 'daily') {
      dispatch({ type: 'OPEN_OR_CREATE_DAILY', dateKey: formatDateKey() });
    } else {
      dispatch({ type: 'CREATE_PAGE' });
    }
  };

  return (
    <div className="cortex-shell">
      <header className="cortex-topbar">
        <div className="cortex-topbar-left">
          {!vault.settings.focusMode && (
            <button
              type="button"
              className="icon-btn"
              title="Abrir painel de notas"
              aria-label="Abrir painel de notas"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={20} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="cortex-brand-pill"
          onClick={() => setCommandOpen(true)}
        >
          <span>{headerIcon}</span>
          <span className="cortex-brand-pill-title">{headerTitle}</span>
        </button>

        <div className="cortex-topbar-right">
          <button
            type="button"
            className="icon-btn"
            title="Busca rápida (⌘K)"
            aria-label="Busca rápida"
            onClick={() => setCommandOpen(true)}
          >
            <Search size={18} />
          </button>

          <button
            type="button"
            className="icon-btn accent"
            title="Criar novo"
            aria-label="Criar novo"
            onClick={handlePrimaryPlus}
          >
            <FilePlus2 size={18} />
          </button>

          {vault.activeTab === 'notes' && activePage && (
            <button
              type="button"
              className="icon-btn"
              title="Opções da nota"
              aria-label="Opções da nota"
              onClick={() => setPageActionsOpen(true)}
            >
              <MoreHorizontal size={19} />
            </button>
          )}

          {vault.activeTab === 'database' && (
            <button
              type="button"
              className="icon-btn"
              title="Configurar status da base"
              aria-label="Configurar status da base"
              onClick={() => setDbConfigSignal((n) => n + 1)}
            >
              <MoreHorizontal size={19} />
            </button>
          )}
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

          {vault.activeTab === 'database' && (
            <DatabaseView
              openNewItemSignal={dbNewItemSignal}
              openConfigSignal={dbConfigSignal}
            />
          )}

          {vault.activeTab === 'graph' && <GraphView />}

          {vault.activeTab === 'daily' && <DailyNotesView />}

          {vault.activeTab === 'settings' && <SettingsView />}
        </main>
      </div>

      {!vault.settings.focusMode && (
        <nav className="cortex-bottom-nav" aria-label="Navegação principal">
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
          <button
            type="button"
            className={`bottom-tab-btn ${vault.activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'settings' })}
          >
            <Settings size={18} />
            <span>Ajustes</span>
          </button>
        </nav>
      )}

      <CommandSheet open={commandOpen} onClose={() => setCommandOpen(false)} />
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
