import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { STATUS_PRESETS } from '../../domain/starterVault';
import type { DatabaseCollection, DatabaseMode } from '../../domain/types';
import { useCortex } from '../../state/CortexContext';
import { BottomSheet } from '../../ui/BottomSheet';

interface CollectionConfigSheetProps {
  open: boolean;
  onClose: () => void;
  collection: DatabaseCollection | undefined;
}

interface EditableStatusRow {
  original: string | null;
  value: string;
}

export function CollectionConfigSheet({
  open,
  onClose,
  collection,
}: CollectionConfigSheetProps) {
  const { vault, dispatch, undo, showToast } = useCortex();
  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<DatabaseMode>('tasks');
  const [rows, setRows] = useState<EditableStatusRow[]>([]);
  const [newStatusName, setNewStatusName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!collection || !open) return;
    setTitle(collection.title);
    setMode(collection.mode);
    setRows(collection.statuses.map((s) => ({ original: s, value: s })));
    setNewStatusName('');
    setConfirmDelete(false);
  }, [collection, open]);

  if (!collection) return null;

  const applyPreset = (presetId: string) => {
    const preset = STATUS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setMode(preset.mode);
    setRows(preset.statuses.map((s, idx) => ({
      original: idx === preset.statuses.length - 1 ? collection.statuses[collection.statuses.length - 1] ?? null : null,
      value: s,
    })));
  };

  const addStatus = () => {
    const clean = newStatusName.trim();
    if (!clean) return;
    if (rows.some((r) => r.value.trim().toLowerCase() === clean.toLowerCase())) {
      showToast('Esse status já existe.');
      return;
    }
    setRows((prev) => [...prev, { original: null, value: clean }]);
    setNewStatusName('');
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    setRows((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeRow = (idx: number) => {
    if (rows.length <= 2) {
      showToast('Mantenha pelo menos 2 status.');
      return;
    }
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    const cleanStatuses = rows.map((r) => r.value.trim()).filter(Boolean);
    if (cleanStatuses.length < 2) {
      showToast('Informe ao menos 2 status válidos.');
      return;
    }
    const statusRenames: Record<string, string> = {};
    for (const row of rows) {
      const nextVal = row.value.trim();
      if (row.original && nextVal && row.original !== nextVal) {
        statusRenames[row.original] = nextVal;
      }
    }

    dispatch({
      type: 'UPDATE_COLLECTION',
      collectionId: collection.id,
      patch: {
        title: title.trim() || collection.title,
        mode,
        icon: mode === 'tasks' ? '✅' : '🗂️',
        statuses: cleanStatuses,
      },
      statusRenames,
    });
    showToast('Status da base atualizados.');
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Configurar Base & Status">
      <div className="sheet-stack">
        <div className="sheet-section">
          <label className="sheet-section-label">Nome da Base</label>
          <input
            className="field-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="sheet-section">
          <label className="sheet-section-label">Tipo de Uso</label>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              style={{ flex: 1 }}
              className={mode === 'tasks' ? 'active' : ''}
              onClick={() => setMode('tasks')}
            >
              ✅ Lista de Tarefas
            </button>
            <button
              type="button"
              style={{ flex: 1 }}
              className={mode === 'project' ? 'active' : ''}
              onClick={() => setMode('project')}
            >
              🗂️ Projeto / Etapas
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <label className="sheet-section-label">Modelos Rápidos de Status</label>
          <div className="chip-row">
            {STATUS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="pill-action"
                onClick={() => applyPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <label className="sheet-section-label">
            Status Personalizados (1º = inicial · último = concluído)
          </label>
          <div className="sheet-stack" style={{ gap: 8 }}>
            {rows.map((row, idx) => (
              <div key={`${row.original ?? 'new'}-${idx}`} className="status-edit-row">
                <input
                  className="field-input"
                  value={row.value}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, value: e.target.value } : item
                      )
                    )
                  }
                />
                <button
                  type="button"
                  className="toolbar-icon-btn"
                  aria-label="Subir status"
                  onClick={() => moveRow(idx, -1)}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="toolbar-icon-btn"
                  aria-label="Descer status"
                  onClick={() => moveRow(idx, 1)}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="toolbar-icon-btn danger"
                  aria-label="Remover status"
                  onClick={() => removeRow(idx)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          <div className="status-edit-row" style={{ marginTop: 4 }}>
            <input
              className="field-input"
              placeholder="Adicionar novo status..."
              value={newStatusName}
              onChange={(e) => setNewStatusName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addStatus();
              }}
            />
            <button type="button" className="btn-secondary" onClick={addStatus}>
              <Plus size={15} /> Add
            </button>
          </div>
        </div>

        <button type="button" className="btn-primary" onClick={handleSave}>
          Salvar Alterações
        </button>

        {vault.collections.length > 1 && (
          <div className="sheet-section">
            {!confirmDelete ? (
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={15} /> Excluir esta base
              </button>
            ) : (
              <div className="confirm-bar">
                <span>Excluir &ldquo;{collection.title}&rdquo; e seus itens?</span>
                <div className="confirm-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => {
                      const colTitle = collection.title;
                      dispatch({
                        type: 'DELETE_COLLECTION',
                        collectionId: collection.id,
                      });
                      showToast(`Base "${colTitle}" excluída`, {
                        label: 'Desfazer',
                        onClick: undo,
                      });
                      onClose();
                    }}
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
