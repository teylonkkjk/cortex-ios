import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Hash,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { PAGE_TEMPLATES } from '../../domain/starterVault';
import { buildPageTree, collectTagCounts, filterPages } from '../../domain/tree';
import type { PageTreeNode } from '../../domain/types';
import { useCortex } from '../../state/CortexContext';

interface VaultDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function VaultDrawer({ open, onClose }: VaultDrawerProps) {
  const { vault, dispatch, undo, showToast } = useCortex();
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const tagCounts = useMemo(() => collectTagCounts(vault.pages, 12), [vault.pages]);
  const filteredPages = useMemo(
    () => filterPages(vault.pages, query, selectedTag),
    [vault.pages, query, selectedTag]
  );

  const isFiltered = query.trim().length > 0 || selectedTag !== null;
  const favorites = useMemo(
    () => filteredPages.filter((p) => p.isFavorite),
    [filteredPages]
  );
  const treeNodes = useMemo(
    () => buildPageTree(filteredPages.filter((p) => !p.isFavorite)),
    [filteredPages]
  );

  const handleSelectPage = (pageId: string) => {
    setPendingDeleteId(null);
    dispatch({ type: 'SELECT_PAGE', pageId });
    onClose();
  };

  const toggleCollapse = (pageId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      return next;
    });
  };

  const renderTreeNode = (node: PageTreeNode) => {
    const { page, depth, children } = node;
    const isCollapsed = collapsedIds.has(page.id);
    const hasChildren = children.length > 0;
    const isConfirming = pendingDeleteId === page.id;

    return (
      <div key={page.id}>
        <div
          className={`tree-row ${page.id === vault.activePageId ? 'active' : ''}`}
          style={{ paddingLeft: 6 + depth * 14 }}
        >
          {hasChildren ? (
            <button
              type="button"
              className="tree-toggle"
              onClick={() => toggleCollapse(page.id)}
              aria-label="Expandir subpáginas"
            >
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          ) : (
            <span className="tree-toggle" />
          )}

          <button
            type="button"
            className="tree-main-btn"
            onClick={() => handleSelectPage(page.id)}
          >
            <span>{page.icon}</span>
            <span className="tree-title">{page.title}</span>
          </button>

          <button
            type="button"
            className="tree-action-btn"
            title="Criar subpágina"
            onClick={() => {
              dispatch({
                type: 'CREATE_PAGE',
                options: { title: 'Subpágina', parentId: page.id },
              });
              onClose();
            }}
          >
            <FilePlus2 size={14} />
          </button>

          {vault.pages.length > 1 && (
            <button
              type="button"
              className={`tree-action-btn ${isConfirming ? 'danger' : ''}`}
              title={isConfirming ? 'Confirmar exclusão' : 'Excluir nota'}
              onClick={() => {
                if (!isConfirming) {
                  setPendingDeleteId(page.id);
                  return;
                }
                const title = page.title;
                dispatch({ type: 'DELETE_PAGE', pageId: page.id });
                setPendingDeleteId(null);
                showToast(`"${title}" excluída`, {
                  label: 'Desfazer',
                  onClick: undo,
                });
              }}
            >
              {isConfirming ? <Check size={14} /> : <Trash2 size={14} />}
            </button>
          )}
        </div>

        {hasChildren && !isCollapsed && children.map(renderTreeNode)}
      </div>
    );
  };

  return (
    <>
      <div
        className={`cortex-sidebar-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
      />
      <aside className={`cortex-sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <span className="sidebar-logo-badge">C</span>
            <span>Cortex Vault</span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className="icon-btn"
              title="Nova nota"
              onClick={() => {
                dispatch({ type: 'CREATE_PAGE' });
                onClose();
              }}
            >
              <FilePlus2 size={18} />
            </button>
            <button type="button" className="icon-btn" title="Fechar" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="sidebar-search-wrap">
          <div className="sidebar-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Filtrar notas e blocos..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section-label">
            <span>Templates Notion</span>
            <button
              type="button"
              style={{ color: 'var(--cortex-accent)', fontSize: 12, fontWeight: 700 }}
              onClick={() => setShowTemplates((v) => !v)}
            >
              {showTemplates ? 'Ocultar' : 'Usar'}
            </button>
          </div>

          {showTemplates && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
              {PAGE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="tree-main-btn"
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                  onClick={() => {
                    dispatch({ type: 'CREATE_PAGE', options: { template: tpl } });
                    setShowTemplates(false);
                    onClose();
                  }}
                >
                  <span>{tpl.icon}</span>
                  <span className="tree-title">{tpl.name}</span>
                </button>
              ))}
            </div>
          )}

          {favorites.length > 0 && (
            <>
              <div className="sidebar-section-label">
                <span>Favoritas</span>
                <Star size={12} />
              </div>
              {favorites.map((page) => (
                <div
                  key={page.id}
                  className={`tree-row ${page.id === vault.activePageId ? 'active' : ''}`}
                  style={{ paddingLeft: 10 }}
                >
                  <button
                    type="button"
                    className="tree-main-btn"
                    onClick={() => handleSelectPage(page.id)}
                  >
                    <span>{page.icon}</span>
                    <span className="tree-title">{page.title}</span>
                  </button>
                </div>
              ))}
            </>
          )}

          <div className="sidebar-section-label">
            <span>
              {isFiltered ? `Resultados (${filteredPages.length})` : `Notas (${vault.pages.length})`}
            </span>
          </div>
          {treeNodes.map(renderTreeNode)}

          {tagCounts.length > 0 && (
            <>
              <div className="sidebar-section-label">
                <span>Tags Obsidian</span>
                <Hash size={12} />
              </div>
              <div className="tag-cloud" style={{ padding: '4px 6px' }}>
                {tagCounts.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    className={`tag-chip ${selectedTag === tag ? 'active' : ''}`}
                    onClick={() =>
                      setSelectedTag((prev) => (prev === tag ? null : tag))
                    }
                  >
                    #{tag} · {count}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
