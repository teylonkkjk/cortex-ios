import { useEffect, useState } from 'react';
import { SlidersHorizontal, Trash2 } from 'lucide-react';
import type {
  DatabasePriority,
  DatabaseRecord,
  NotePage,
} from '../../domain/types';
import { BottomSheet } from '../../ui/BottomSheet';

const PRIORITIES: DatabasePriority[] = ['Alta', 'Média', 'Baixa'];

interface RecordSheetProps {
  record: DatabaseRecord | null;
  statuses: string[];
  pages: NotePage[];
  onClose: () => void;
  onUpdate: (recordId: string, patch: Partial<DatabaseRecord>) => void;
  onDelete: (recordId: string) => void;
  onOpenLinkedPage: (pageId: string) => void;
  onOpenStatusConfig: () => void;
}

export function RecordSheet({
  record,
  statuses,
  pages,
  onClose,
  onUpdate,
  onDelete,
  onOpenLinkedPage,
  onOpenStatusConfig,
}: RecordSheetProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState('');

  useEffect(() => {
    if (!record) return;
    setTitle(record.title);
    setNotes(record.notes);
    setDueDate(record.dueDate);
  }, [record]);

  if (!record) return null;

  return (
    <BottomSheet open={Boolean(record)} onClose={onClose} title="Editar Item">
      <div className="sheet-stack">
        <div className="sheet-section">
          <label className="sheet-section-label">Título</label>
          <input
            className="field-input"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              onUpdate(record.id, { title: e.target.value });
            }}
          />
        </div>

        <div className="sheet-section">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <label className="sheet-section-label">Status</label>
            <button
              type="button"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--cortex-accent)',
              }}
              onClick={() => {
                onClose();
                onOpenStatusConfig();
              }}
            >
              <SlidersHorizontal size={12} /> Personalizar status
            </button>
          </div>
          <div className="chip-row">
            {statuses.map((st) => (
              <button
                key={st}
                type="button"
                className={`pill-action ${record.status === st ? 'active' : ''}`}
                onClick={() => onUpdate(record.id, { status: st })}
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
                className={`pill-action ${record.priority === pr ? 'active' : ''}`}
                onClick={() => onUpdate(record.id, { priority: pr })}
              >
                <span className={`priority-${pr}`}>●</span> {pr}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <label className="sheet-section-label">Prazo & Nota Ligada</label>
          <input
            type="date"
            className="field-input"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              onUpdate(record.id, { dueDate: e.target.value });
            }}
          />
          <select
            className="field-input"
            value={record.linkedPageId ?? ''}
            onChange={(e) =>
              onUpdate(record.id, {
                linkedPageId: e.target.value || undefined,
              })
            }
          >
            <option value="">Sem nota conectada</option>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon} {p.title}
              </option>
            ))}
          </select>
          {record.linkedPageId && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onOpenLinkedPage(record.linkedPageId!);
                onClose();
              }}
            >
              Abrir nota conectada
            </button>
          )}
        </div>

        <div className="sheet-section">
          <label className="sheet-section-label">Anotações</label>
          <textarea
            className="field-input"
            rows={3}
            value={notes}
            placeholder="Detalhes deste item..."
            onChange={(e) => {
              setNotes(e.target.value);
              onUpdate(record.id, { notes: e.target.value });
            }}
          />
        </div>

        <button
          type="button"
          className="btn-danger-outline"
          onClick={() => {
            onDelete(record.id);
            onClose();
          }}
        >
          <Trash2 size={16} /> Excluir item
        </button>
      </div>
    </BottomSheet>
  );
}
