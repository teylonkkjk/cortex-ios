import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  Download,
  Link2,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
} from 'lucide-react';
import { formatDateKey } from '../../domain/markdown';
import { DEFAULT_TASK_STATUSES, STATUS_PRESETS } from '../../domain/starterVault';
import type {
  DatabasePriority,
  DatabaseRecord,
  DatabaseStatus,
  DatabaseViewMode,
} from '../../domain/types';
import { exportRecordsCsv } from '../../services/fileExport';
import { useCortex } from '../../state/CortexContext';
import { BottomSheet } from '../../ui/BottomSheet';
import { CollectionConfigSheet } from './CollectionConfigSheet';
import { RecordSheet } from './RecordSheet';

const PRIORITIES: DatabasePriority[] = ['Alta', 'Média', 'Baixa'];

function nextStatusOf(current: DatabaseStatus, statuses: string[]): DatabaseStatus {
  const idx = statuses.indexOf(current);
  if (idx === -1) return statuses[0] ?? 'A fazer';
  return statuses[(idx + 1) % statuses.length];
}

interface DatabaseViewProps {
  openNewItemSignal?: number;
  openConfigSignal?: number;
}

export function DatabaseView({
  openNewItemSignal = 0,
  openConfigSignal = 0,
}: DatabaseViewProps) {
  const { vault, dispatch, undo, showToast } = useCortex();
  const [viewMode, setViewMode] = useState<DatabaseViewMode>('list');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [newRecordOpen, setNewRecordOpen] = useState(false);
  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftPriority, setDraftPriority] = useState<DatabasePriority>('Média');
  const [draftStatus, setDraftStatus] = useState<DatabaseStatus>('A fazer');
  const [draftLinkedPageId, setDraftLinkedPageId] = useState('');

  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionPresetId, setNewCollectionPresetId] = useState('simple');

  const activeCollection =
    vault.collections.find((c) => c.id === vault.activeCollectionId) ??
    vault.collections[0];

  const statuses = useMemo(
    () =>
      activeCollection?.statuses?.length
        ? activeCollection.statuses
        : DEFAULT_TASK_STATUSES,
    [activeCollection]
  );

  const doneStatus = statuses[statuses.length - 1];

  useEffect(() => {
    if (openNewItemSignal > 0) {
      setDraftStatus(statuses[0] ?? 'A fazer');
      setNewRecordOpen(true);
    }
  }, [openNewItemSignal, statuses]);

  useEffect(() => {
    if (openConfigSignal > 0) {
      setConfigOpen(true);
    }
  }, [openConfigSignal]);

  const scopedRecords = useMemo(
    () => vault.records.filter((r) => r.collectionId === activeCollection?.id),
    [vault.records, activeCollection]
  );

  const editingRecord = useMemo(
    () => scopedRecords.find((r) => r.id === editingRecordId) ?? null,
    [scopedRecords, editingRecordId]
  );

  const openNewRecordSheet = () => {
    setDraftStatus(statuses[0] ?? 'A fazer');
    setNewRecordOpen(true);
  };

  const handleCreateRecord = () => {
    const clean = draftTitle.trim();
    if (!clean || !activeCollection) return;
    dispatch({
      type: 'ADD_RECORD',
      collectionId: activeCollection.id,
      input: {
        title: clean,
        status: statuses.includes(draftStatus) ? draftStatus : statuses[0],
        priority: draftPriority,
        dueDate: formatDateKey(),
        tags: ['cortex'],
        linkedPageId: draftLinkedPageId || undefined,
        notes: '',
      },
    });
    setDraftTitle('');
    setDraftLinkedPageId('');
    setNewRecordOpen(false);
    showToast('Item adicionado.');
  };

  const handleDeleteRecord = (recordId: string) => {
    dispatch({ type: 'DELETE_RECORD', recordId });
    showToast('Item removido', { label: 'Desfazer', onClick: undo });
  };

  return (
    <div className="view-scroll">
      <div className="view-container">
        <div className="view-header">
          <div style={{ minWidth: 0, flex: '1 1 200px' }}>
            <h2 className="view-title">
              {activeCollection?.icon} {activeCollection?.title}
            </h2>
            <p className="view-subtitle">{activeCollection?.description}</p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfigOpen(true)}
            >
              <SlidersHorizontal size={15} /> Status
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={openNewRecordSheet}
            >
              <Plus size={16} /> Novo
            </button>
          </div>
        </div>

        <div className="collections-strip">
          {vault.collections.map((col) => (
            <button
              key={col.id}
              type="button"
              className={`pill-action ${col.id === activeCollection?.id ? 'active' : ''}`}
              style={{ flexShrink: 0 }}
              onClick={() =>
                dispatch({ type: 'SELECT_COLLECTION', collectionId: col.id })
              }
            >
              {col.icon} {col.title}
            </button>
          ))}
          <button
            type="button"
            className="pill-action"
            style={{ flexShrink: 0 }}
            onClick={() => setNewCollectionOpen(true)}
          >
            <Plus size={14} /> Nova Base
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div className="segmented">
            <button
              type="button"
              className={viewMode === 'list' ? 'active' : ''}
              onClick={() => setViewMode('list')}
            >
              Lista
            </button>
            <button
              type="button"
              className={viewMode === 'kanban' ? 'active' : ''}
              onClick={() => setViewMode('kanban')}
            >
              Kanban
            </button>
            <button
              type="button"
              className={viewMode === 'table' ? 'active' : ''}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              exportRecordsCsv(activeCollection?.title || 'database', scopedRecords)
            }
          >
            <Download size={14} /> CSV
          </button>
        </div>

        {viewMode === 'list' && (
          <div className="record-card-list">
            {scopedRecords.map((rec: DatabaseRecord) => {
              const linked = vault.pages.find((p) => p.id === rec.linkedPageId);
              const isDone = rec.status === doneStatus;
              return (
                <div
                  key={rec.id}
                  className="record-card"
                  onClick={() => setEditingRecordId(rec.id)}
                >
                  <div className="record-card-row">
                    <button
                      type="button"
                      className="record-check-btn"
                      aria-label={isDone ? 'Reabrir tarefa' : 'Concluir tarefa'}
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: 'TOGGLE_RECORD_DONE', recordId: rec.id });
                      }}
                    >
                      {isDone ? (
                        <CheckSquare size={20} color="var(--cortex-accent)" />
                      ) : (
                        <Square size={20} />
                      )}
                    </button>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="record-card-top">
                        <span className={`record-card-title ${isDone ? 'done' : ''}`}>
                          {rec.title}
                        </span>
                        <button
                          type="button"
                          className="status-pill-btn"
                          title="Toque para avançar status"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({
                              type: 'UPDATE_RECORD',
                              recordId: rec.id,
                              patch: { status: nextStatusOf(rec.status, statuses) },
                            });
                          }}
                        >
                          {rec.status}
                        </button>
                      </div>

                      <div className="record-card-meta" style={{ marginTop: 6 }}>
                        <span className={`priority-${rec.priority}`}>● {rec.priority}</span>
                        <span>{rec.dueDate}</span>
                        {linked && (
                          <button
                            type="button"
                            className="wikilink-pill"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch({ type: 'SELECT_PAGE', pageId: linked.id });
                            }}
                          >
                            <Link2 size={11} /> {linked.icon} {linked.title}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {viewMode === 'kanban' && (
          <div className="kanban-snap-grid">
            {statuses.map((status) => {
              const items = scopedRecords.filter((r) => r.status === status);
              return (
                <div key={status} className="kanban-col">
                  <div className="kanban-col-head">
                    <span>{status}</span>
                    <span className="status-badge">{items.length}</span>
                  </div>
                  {items.map((item) => {
                    const linked = vault.pages.find((p) => p.id === item.linkedPageId);
                    const next = nextStatusOf(item.status, statuses);
                    return (
                      <div
                        key={item.id}
                        className="kanban-card"
                        onClick={() => setEditingRecordId(item.id)}
                      >
                        <div style={{ fontWeight: 650, fontSize: 14 }}>{item.title}</div>
                        <div className="record-card-meta">
                          <span className={`priority-${item.priority}`}>● {item.priority}</span>
                          {linked && (
                            <button
                              type="button"
                              className="wikilink-pill"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatch({ type: 'SELECT_PAGE', pageId: linked.id });
                              }}
                            >
                              {linked.icon} Nota
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          className="kanban-advance-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({
                              type: 'UPDATE_RECORD',
                              recordId: item.id,
                              patch: { status: next },
                            });
                          }}
                        >
                          Mover para {next} <ArrowRight size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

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
                  const linked = vault.pages.find((p) => p.id === rec.linkedPageId);
                  return (
                    <tr key={rec.id}>
                      <td>
                        <button
                          type="button"
                          style={{ textAlign: 'left', fontWeight: 600 }}
                          onClick={() => setEditingRecordId(rec.id)}
                        >
                          {rec.title}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="status-pill-btn"
                          onClick={() =>
                            dispatch({
                              type: 'UPDATE_RECORD',
                              recordId: rec.id,
                              patch: { status: nextStatusOf(rec.status, statuses) },
                            })
                          }
                        >
                          {rec.status}
                        </button>
                      </td>
                      <td className={`priority-${rec.priority}`}>{rec.priority}</td>
                      <td>
                        {linked ? (
                          <button
                            type="button"
                            className="wikilink-pill"
                            onClick={() =>
                              dispatch({ type: 'SELECT_PAGE', pageId: linked.id })
                            }
                          >
                            <Link2 size={12} /> {linked.icon} {linked.title}
                          </button>
                        ) : (
                          <span className="muted-copy">—</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="tree-action-btn"
                          onClick={() => handleDeleteRecord(rec.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RecordSheet
        record={editingRecord}
        statuses={statuses}
        pages={vault.pages}
        onClose={() => setEditingRecordId(null)}
        onUpdate={(recordId, patch) =>
          dispatch({ type: 'UPDATE_RECORD', recordId, patch })
        }
        onDelete={handleDeleteRecord}
        onOpenLinkedPage={(pageId) => dispatch({ type: 'SELECT_PAGE', pageId })}
        onOpenStatusConfig={() => setConfigOpen(true)}
      />

      <CollectionConfigSheet
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        collection={activeCollection}
      />

      <BottomSheet
        open={newRecordOpen}
        onClose={() => setNewRecordOpen(false)}
        title="Novo Item"
      >
        <div className="sheet-stack">
          <div className="sheet-section">
            <label className="sheet-section-label">Título</label>
            <input
              className="field-input"
              placeholder="Ex: Comprar cabo USB-C ou revisar módulo..."
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="sheet-section">
            <label className="sheet-section-label">Status inicial</label>
            <div className="chip-row">
              {statuses.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`pill-action ${draftStatus === st ? 'active' : ''}`}
                  onClick={() => setDraftStatus(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet-section">
            <label className="sheet-section-label">Prioridade</label>
            <div className="chip-row">
              {PRIORITIES.map((pr) => (
                <button
                  key={pr}
                  type="button"
                  className={`pill-action ${draftPriority === pr ? 'active' : ''}`}
                  onClick={() => setDraftPriority(pr)}
                >
                  <span className={`priority-${pr}`}>●</span> {pr}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet-section">
            <label className="sheet-section-label">Conectar a uma nota (opcional)</label>
            <select
              className="field-input"
              value={draftLinkedPageId}
              onChange={(e) => setDraftLinkedPageId(e.target.value)}
            >
              <option value="">Sem vínculo</option>
              {vault.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon} {p.title}
                </option>
              ))}
            </select>
          </div>

          <button type="button" className="btn-primary" onClick={handleCreateRecord}>
            <Plus size={16} /> Adicionar na Base
          </button>
        </div>
      </BottomSheet>

      <BottomSheet
        open={newCollectionOpen}
        onClose={() => setNewCollectionOpen(false)}
        title="Criar Nova Base"
      >
        <div className="sheet-stack">
          <div className="sheet-section">
            <label className="sheet-section-label">Nome</label>
            <input
              className="field-input"
              placeholder="Ex: Mercado, Rotina, Estudos, Sprint..."
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="sheet-section">
            <label className="sheet-section-label">Modelo de Status</label>
            <div className="sheet-stack" style={{ gap: 8 }}>
              {STATUS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`sheet-list-row ${
                    newCollectionPresetId === preset.id ? 'active' : ''
                  }`}
                  style={
                    newCollectionPresetId === preset.id
                      ? {
                          borderColor: 'var(--cortex-accent)',
                          background: 'var(--accent-soft)',
                        }
                      : undefined
                  }
                  onClick={() => setNewCollectionPresetId(preset.id)}
                >
                  <span style={{ fontWeight: 650 }}>{preset.label}</span>
                  <span className="muted-badge">{preset.statuses.join(' → ')}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              if (!newCollectionName.trim()) return;
              const preset =
                STATUS_PRESETS.find((p) => p.id === newCollectionPresetId) ??
                STATUS_PRESETS[0];
              dispatch({
                type: 'CREATE_COLLECTION',
                title: newCollectionName,
                mode: preset.mode,
                statuses: preset.statuses,
              });
              setNewCollectionName('');
              setNewCollectionOpen(false);
            }}
          >
            Criar Base
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
