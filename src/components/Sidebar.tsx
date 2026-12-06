import { useMemo, useState } from 'react';
import {
  FilePlus2,
  Hash,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { getPageAllTags } from '../core/markdownEngine';
import { PAGE_TEMPLATES } from '../core/starterVault';
import type { NotePage, PageTemplate } from '../core/types';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  pages: NotePage[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onCreatePage: (options?: { template?: PageTemplate }) => void;
  onDeletePage: (pageId: string) => void;
}

export function Sidebar({
  open,
  onClose,
  pages,
  activePageId,
  onSelectPage,
  onCreatePage,
  onDeletePage,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of pages) {
      for (const t of getPageAllTags(p)) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [pages]);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages.filter((p) => {
      const tags = getPageAllTags(p);
      if (selectedTag && !tags.includes(selectedTag)) return false;
      if (!q) return true;
      if (p.title.toLowerCase().includes(q)) return true;
      return p.blocks.some((b) => b.content.toLowerCase().includes(q));
    });
  }, [pages, query, selectedTag]);

  const favorites = filteredPages.filter((p) => p.isFavorite);
  const regularPages = filteredPages.filter((p) => !p.isFavorite);

  const handlePickPage = (id: string) => {
    onSelectPage(id);
    onClose();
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
              className="icon-btn"
              title="Nova nota"
              onClick={() => {
                onCreatePage();
                onClose();
              }}
            >
              <FilePlus2 size={17} />
            </button>
            <button className="icon-btn" title="Fechar menu" onClick={onClose}>
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="sidebar-search-wrap">
          <div className="sidebar-search">
            <Search size={15} />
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
              style={{ color: 'var(--cortex-accent)', fontSize: 11, fontWeight: 700 }}
              onClick={() => setShowTemplates((v) => !v)}
            >
              {showTemplates ? 'Ocultar' : 'Usar'}
            </button>
          </div>

          {showTemplates && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
              {PAGE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  className="sidebar-item"
                  onClick={() => {
                    onCreatePage({ template: tpl });
                    setShowTemplates(false);
                    onClose();
                  }}
                >
                  <span className="sidebar-item-main">
                    <span>{tpl.icon}</span>
                    <span className="sidebar-item-title">{tpl.name}</span>
                  </span>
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
                  className={`sidebar-item ${page.id === activePageId ? 'active' : ''}`}
                  onClick={() => handlePickPage(page.id)}
                >
                  <span className="sidebar-item-main">
                    <span>{page.icon}</span>
                    <span className="sidebar-item-title">{page.title}</span>
                  </span>
                </div>
              ))}
            </>
          )}

          <div className="sidebar-section-label">
            <span>Todas as Notas ({regularPages.length})</span>
          </div>
          {regularPages.map((page) => (
            <div
              key={page.id}
              className={`sidebar-item ${page.id === activePageId ? 'active' : ''}`}
              onClick={() => handlePickPage(page.id)}
            >
              <span className="sidebar-item-main">
                <span>{page.icon}</span>
                <span className="sidebar-item-title">{page.title}</span>
              </span>
              {pages.length > 1 && (
                <button
                  className="block-mini-btn"
                  title="Excluir nota"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePage(page.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}

          {allTags.length > 0 && (
            <>
              <div className="sidebar-section-label">
                <span>Tags Obsidian</span>
                <Hash size={12} />
              </div>
              <div className="tag-cloud">
                {allTags.map(([tag, count]) => (
                  <button
                    key={tag}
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
