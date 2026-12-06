import { useState } from 'react';
import {
  Code2,
  Copy,
  Eye,
  FilePlus2,
  FileText,
  Image,
  Smile,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import { COVER_PRESETS } from '../../domain/starterVault';
import type { NotePage } from '../../domain/types';
import { exportPageMarkdown } from '../../services/fileExport';
import { useCortex } from '../../state/CortexContext';
import { BottomSheet } from '../../ui/BottomSheet';

const EMOJI_CHOICES = [
  '🧠',
  '📝',
  '🕸️',
  '📱',
  '⚡',
  '📥',
  '📅',
  '🚀',
  '📚',
  '🎯',
  '💡',
  '🔥',
  '🌿',
  '🧩',
  '🗂️',
  '✨',
];

interface PageActionsSheetProps {
  open: boolean;
  onClose: () => void;
  page: NotePage;
  rawMarkdownMode: boolean;
  onToggleMarkdownMode: () => void;
}

export function PageActionsSheet({
  open,
  onClose,
  page,
  rawMarkdownMode,
  onToggleMarkdownMode,
}: PageActionsSheetProps) {
  const { vault, canUndo, dispatch, undo, showToast } = useCortex();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleClose = () => {
    setConfirmDelete(false);
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={handleClose} title="Opções da Nota">
      <div className="sheet-stack">
        <div className="action-grid">
          <button
            type="button"
            className={`sheet-action-tile ${page.isFavorite ? 'active' : ''}`}
            onClick={() => {
              dispatch({
                type: 'UPDATE_PAGE',
                pageId: page.id,
                patch: { isFavorite: !page.isFavorite },
              });
              handleClose();
            }}
          >
            <Star size={18} />
            <span>{page.isFavorite ? 'Remover Favorita' : 'Favoritar'}</span>
          </button>

          <button
            type="button"
            className={`sheet-action-tile ${rawMarkdownMode ? 'active' : ''}`}
            onClick={() => {
              onToggleMarkdownMode();
              handleClose();
            }}
          >
            <Code2 size={18} />
            <span>{rawMarkdownMode ? 'Modo Blocos' : 'Markdown Bruto'}</span>
          </button>

          <button
            type="button"
            className={`sheet-action-tile ${vault.settings.focusMode ? 'active' : ''}`}
            onClick={() => {
              dispatch({
                type: 'UPDATE_SETTINGS',
                patch: { focusMode: !vault.settings.focusMode },
              });
              handleClose();
            }}
          >
            <Eye size={18} />
            <span>{vault.settings.focusMode ? 'Sair do Foco' : 'Modo Foco'}</span>
          </button>

          <button
            type="button"
            className="sheet-action-tile"
            onClick={() => {
              dispatch({
                type: 'CREATE_PAGE',
                options: { title: 'Subpágina', parentId: page.id },
              });
              handleClose();
            }}
          >
            <FilePlus2 size={18} />
            <span>Criar Subpágina</span>
          </button>

          <button
            type="button"
            className="sheet-action-tile"
            onClick={() => {
              dispatch({ type: 'DUPLICATE_PAGE', pageId: page.id });
              showToast('Nota duplicada.');
              handleClose();
            }}
          >
            <Copy size={18} />
            <span>Duplicar Nota</span>
          </button>

          <button
            type="button"
            className="sheet-action-tile"
            onClick={() => {
              exportPageMarkdown(page);
              showToast('Arquivo .md exportado.');
              handleClose();
            }}
          >
            <FileText size={18} />
            <span>Exportar .md</span>
          </button>

          {canUndo && (
            <button
              type="button"
              className="sheet-action-tile"
              onClick={() => {
                undo();
                handleClose();
              }}
            >
              <Undo2 size={18} />
              <span>Desfazer última ação</span>
            </button>
          )}
        </div>

        <div className="sheet-section">
          <div className="sheet-section-label">
            <Smile size={14} /> Ícone da página
          </div>
          <div className="emoji-picker-grid">
            {EMOJI_CHOICES.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className={`emoji-option ${page.icon === emoji ? 'active' : ''}`}
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_PAGE',
                    pageId: page.id,
                    patch: { icon: emoji },
                  })
                }
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <div className="sheet-section-label">
            <Image size={14} /> Capa da página
          </div>
          <div className="chip-row">
            {COVER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`pill-action ${page.cover === preset.gradient ? 'active' : ''}`}
                onClick={() =>
                  dispatch({
                    type: 'UPDATE_PAGE',
                    pageId: page.id,
                    patch: { cover: preset.gradient },
                  })
                }
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {vault.pages.length > 1 && (
          <div className="sheet-section">
            {!confirmDelete ? (
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={16} /> Excluir esta nota
              </button>
            ) : (
              <div className="confirm-bar">
                <span>Excluir &ldquo;{page.title}&rdquo;?</span>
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
                      const title = page.title;
                      dispatch({ type: 'DELETE_PAGE', pageId: page.id });
                      showToast(`"${title}" excluída`, {
                        label: 'Desfazer',
                        onClick: undo,
                      });
                      handleClose();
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
