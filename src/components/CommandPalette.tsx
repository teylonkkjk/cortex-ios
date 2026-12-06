import { useMemo, useState } from 'react';
import { Calendar, FilePlus2, Network, Search, Table2, X } from 'lucide-react';
import type { MainTab, NotePage } from '../core/types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  pages: NotePage[];
  onSelectPage: (pageId: string) => void;
  onCreatePage: (title?: string) => void;
  onSwitchTab: (tab: MainTab) => void;
  onOpenDaily: () => void;
}

export function CommandPalette({
  open,
  onClose,
  pages,
  onSelectPage,
  onCreatePage,
  onSwitchTab,
  onOpenDaily,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pages.slice(0, 8);
    return pages
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          p.blocks.some((b) => b.content.toLowerCase().includes(q))
      )
      .slice(0, 10);
  }, [pages, query]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
            <Search size={17} color="var(--cortex-accent)" />
            <input
              className="field-input"
              placeholder="Ir para nota, #tag, ou criar nova..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <button className="icon-btn" onClick={onClose} style={{ marginLeft: 8 }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          <button
            className="pill-action"
            onClick={() => {
              onCreatePage(query.trim() || undefined);
              setQuery('');
              onClose();
            }}
          >
            <FilePlus2 size={14} />
            {query.trim() ? `Criar "${query.trim()}"` : 'Nova Nota'}
          </button>
          <button
            className="pill-action"
            onClick={() => {
              onOpenDaily();
              onClose();
            }}
          >
            <Calendar size={14} /> Nota Diária
          </button>
          <button
            className="pill-action"
            onClick={() => {
              onSwitchTab('database');
              onClose();
            }}
          >
            <Table2 size={14} /> Databases
          </button>
          <button
            className="pill-action"
            onClick={() => {
              onSwitchTab('graph');
              onClose();
            }}
          >
            <Network size={14} /> Grafo
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {matches.map((page) => (
            <button
              key={page.id}
              className="sidebar-item"
              onClick={() => {
                onSelectPage(page.id);
                setQuery('');
                onClose();
              }}
            >
              <span className="sidebar-item-main">
                <span>{page.icon}</span>
                <span className="sidebar-item-title">{page.title}</span>
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {page.blocks.length} blocos
              </span>
            </button>
          ))}
          {matches.length === 0 && (
            <div style={{ padding: 14, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Nenhuma nota encontrada. Clique em &ldquo;Criar&rdquo; acima para gerar instantaneamente.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
