import { useMemo, useState } from 'react';
import { Download, Link2, Plus, Trash2 } from 'lucide-react';
import type {
  DatabaseCollection,
  DatabasePriority,
  DatabaseRecord,
  DatabaseStatus,
  DatabaseViewMode,
  NotePage,
} from '../core/types';
import { formatDateKey } from '../core/markdownEngine';

interface DatabaseViewProps {
  collections: DatabaseCollection[];
  activeCollectionId: string;
  records: DatabaseRecord[];
  pages: NotePage[];
  onSelectCollection: (id: string) => void;
  onCreateCollection: (title: string) => void;
  onAddRecord: (
    collectionId: string,
    input: Omit<DatabaseRecord, 'id' | 'collectionId' | 'createdAt' | 'updatedAt'>
  ) => void;
  onUpdateRecord: (recordId: string, patch: Partial<DatabaseRecord>) => void;
  onDeleteRecord: (recordId: string) => void;
  onSelectPage: (pageId: string) => void;
}

const STATUSES: DatabaseStatus[] = [
  'Backlog',
  'Em progresso',
  'Revisão',
  'Concluído',
];

const PRIORITIES: DatabasePriority[] = ['Alta', 'Média', 'Baixa'];

export function DatabaseView({
  collections,
  activeCollectionId,
  records,
  pages,
  onSelectCollection,
  onCreateCollection,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onSelectPage,
}: DatabaseViewProps) {
  const [viewMode, setViewMode] = useState<DatabaseViewMode>('table');
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<DatabasePriority>('Média');
  const [newCollectionName, setNewCollectionName] = useState('');

  const activeCollection =
    collections.find((c) => c.id === activeCollectionId) ?? collections[0];

  const scopedRecords = useMemo(
    () => records.filter((r) => r.collectionId === activeCollection?.id),
    [records, activeCollection]
  );

  const handleAddItem = () => {
    const clean = newTitle.trim();
    if (!clean || !activeCollection) return;
    onAddRecord(activeCollection.id, {
      title: clean,
      status: 'Backlog',
      priority: newPriority,
      dueDate: formatDateKey(),
      tags: ['cortex'],
      notes: '',
    });
    setNewTitle('');
  };

  const handleExportCsv = () => {
    const header = ['Titulo', 'Status', 'Prioridade', 'Prazo', 'Tags'];
    const rows = scopedRecords.map((r) => [
      `"${r.title.replace(/"/g, '""')}"`,
      r.status,
      r.priority,
      r.dueDate,
      `"${r.tags.join(', ')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCollection?.title || 'database'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <h2 className="view-title">
            {activeCollection?.icon} {activeCollection?.title}
          </h2>
          <p className="view-subtitle">{activeCollection?.description}</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div className="segmented">
            <button
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
            <button
              className={viewMode === 'kanban' ? 'active' : ''}
              onClick={() => setViewMode('kanban')}
            >
              Kanban
            </button>
            <button
              className={viewMode === 'list' ? 'active' : ''}
              onClick={() => setViewMode('list')}
            >
              Lista
            </button>
          </div>
          <button className="btn-secondary" onClick={handleExportCsv}>
            <Download size={14} /> CSV
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {collections.map((col) => (
          <button
            key={col.id}
            className={`pill-action ${col.id === activeCollection?.id ? 'active' : ''}`}
            onClick={() => onSelectCollection(col.id)}
          >
            {col.icon} {col.title}
          </button>
        ))}
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            className="field-input"
            style={{ width: 150, padding: '5px 10px', fontSize: 13 }}
            placeholder="Nova base..."
            value={newCollectionName}
            onChange={(e) => setNewCollectionName(e.target.value)}
          />
          <button
            className="btn-secondary"
            onClick={() => {
              if (!newCollectionName.trim()) return;
              onCreateCollection(newCollectionName);
              setNewCollectionName('');
            }}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          className="field-input"
          style={{ flex: '1 1 220px' }}
          placeholder="Adicionar registro na base..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAddItem();
          }}
        />
        <select
          className="field-input"
          style={{ width: 130 }}
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as DatabasePriority)}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button className="btn-primary" onClick={handleAddItem}>
          <Plus size={15} /> Adicionar
        </button>
      </div>

      {viewMode === 'table' && (
        <div className="db-table-wrap">
          <table className="db-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Status</th>
                <th>Prioridade</th>
                <th>Nota Ligada</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {scopedRecords.map((rec) => {
                const linked = pages.find((p) => p.id === rec.linkedPageId);
                return (
                  <tr key={rec.id}>
                    <td>
                      <input
                        style={{
                          width: '100%',
                          border: 'none',
                          background: 'transparent',
                          outline: 'none',
                        }}
                        value={rec.title}
                        onChange={(e) =>
                          onUpdateRecord(rec.id, { title: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <select
                        className="field-input"
                        style={{ padding: '4px 8px', fontSize: 13 }}
                        value={rec.status}
                        onChange={(e) =>
                          onUpdateRecord(rec.id, {
                            status: e.target.value as DatabaseStatus,
                          })
                        }
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className={`field-input priority-${rec.priority}`}
                        style={{ padding: '4px 8px', fontSize: 13 }}
                        value={rec.priority}
                        onChange={(e) =>
                          onUpdateRecord(rec.id, {
                            priority: e.target.value as DatabasePriority,
                          })
                        }
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {linked ? (
                        <button
                          className="wikilink-pill"
                          onClick={() => onSelectPage(linked.id)}
                        >
                          <Link2 size={12} /> {linked.icon} {linked.title}
                        </button>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                      )}
                    </td>
                    <td>
                      <button
                        className="block-mini-btn"
                        onClick={() => onDeleteRecord(rec.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewMode === 'kanban' && (
        <div className="kanban-grid">
          {STATUSES.map((status) => {
            const items = scopedRecords.filter((r) => r.status === status);
            return (
              <div key={status} className="kanban-col">
                <div className="kanban-col-head">
                  <span>{status}</span>
                  <span className="status-badge">{items.length}</span>
                </div>
                {items.map((item) => {
                  const linked = pages.find((p) => p.id === item.linkedPageId);
                  return (
                    <div key={item.id} className="kanban-card">
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 12,
                        }}
                      >
                        <span className={`priority-${item.priority}`}>● {item.priority}</span>
                        {linked && (
                          <button
                            className="wikilink-pill"
                            onClick={() => onSelectPage(linked.id)}
                          >
                            {linked.icon} Nota
                          </button>
                        )}
                      </div>
                      <select
                        className="field-input"
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        value={item.status}
                        onChange={(e) =>
                          onUpdateRecord(item.id, {
                            status: e.target.value as DatabaseStatus,
                          })
                        }
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            Mover: {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {scopedRecords.map((rec) => (
            <div key={rec.id} className="kanban-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ fontWeight: 600 }}>{rec.title}</div>
                <span className="status-badge">{rec.status}</span>
              </div>
              <div style={{ display: 'flex', gap: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
                <span className={`priority-${rec.priority}`}>Prioridade {rec.priority}</span>
                <span>Prazo: {rec.dueDate}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
