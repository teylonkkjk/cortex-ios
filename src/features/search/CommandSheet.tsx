import { useMemo, useState } from 'react';
import { Calendar, FilePlus2, Network, Search, Table2 } from 'lucide-react';
import { filterPages } from '../../domain/tree';
import { useCortex } from '../../state/CortexContext';
import { BottomSheet } from '../../ui/BottomSheet';

interface CommandSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CommandSheet({ open, onClose }: CommandSheetProps) {
  const { vault, dispatch } = useCortex();
  const [query, setQuery] = useState('');

  const matches = useMemo(
    () => filterPages(vault.pages, query, null).slice(0, 10),
    [vault.pages, query]
  );

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={handleClose} title="Busca Rápida">
      <div className="sheet-stack">
        <div className="sidebar-search">
          <Search size={17} color="var(--cortex-accent)" />
          <input
            type="search"
            placeholder="Ir para nota, #tag, ou criar nova..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        <div className="chip-row">
          <button
            type="button"
            className="pill-action active"
            onClick={() => {
              dispatch({
                type: 'CREATE_PAGE',
                options: { title: query.trim() || undefined },
              });
              handleClose();
            }}
          >
            <FilePlus2 size={14} />
            {query.trim() ? `Criar "${query.trim()}"` : 'Nova Nota'}
          </button>
          <button
            type="button"
            className="pill-action"
            onClick={() => {
              dispatch({ type: 'OPEN_OR_CREATE_DAILY' });
              handleClose();
            }}
          >
            <Calendar size={14} /> Nota Diária
          </button>
          <button
            type="button"
            className="pill-action"
            onClick={() => {
              dispatch({ type: 'SET_TAB', tab: 'database' });
              handleClose();
            }}
          >
            <Table2 size={14} /> Bases
          </button>
          <button
            type="button"
            className="pill-action"
            onClick={() => {
              dispatch({ type: 'SET_TAB', tab: 'graph' });
              handleClose();
            }}
          >
            <Network size={14} /> Grafo
          </button>
        </div>

        <div className="sheet-stack" style={{ gap: 8 }}>
          {matches.map((page) => (
            <button
              key={page.id}
              type="button"
              className="sheet-list-row"
              onClick={() => {
                dispatch({ type: 'SELECT_PAGE', pageId: page.id });
                handleClose();
              }}
            >
              <span>
                {page.icon} {page.title}
              </span>
              <span className="muted-badge">{page.blocks.length} blocos</span>
            </button>
          ))}
          {matches.length === 0 && (
            <div className="muted-copy" style={{ textAlign: 'center', padding: 12 }}>
              Nenhuma nota encontrada. Toque em &ldquo;Criar&rdquo; acima para gerar agora.
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
