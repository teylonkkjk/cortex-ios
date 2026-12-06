import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Heading2,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { Block } from '../../domain/types';

interface EditorToolbarProps {
  targetBlock: Block | undefined;
  canUndo: boolean;
  onUndo: () => void;
  onOpenSlash: () => void;
  onOpenWikilink: () => void;
  onToggleTodo: () => void;
  onToggleH2: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onAddBelow: () => void;
  onDelete: () => void;
}

export function EditorToolbar({
  targetBlock,
  canUndo,
  onUndo,
  onOpenSlash,
  onOpenWikilink,
  onToggleTodo,
  onToggleH2,
  onMoveUp,
  onMoveDown,
  onAddBelow,
  onDelete,
}: EditorToolbarProps) {
  if (!targetBlock) return null;

  return (
    <div className="editor-toolbar" role="toolbar" aria-label="Ações rápidas do bloco">
      <div className="editor-toolbar-scroll">
        <button
          type="button"
          className="toolbar-chip accent"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onAddBelow}
        >
          <Plus size={15} /> Bloco
        </button>

        <button
          type="button"
          className="toolbar-chip"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onOpenSlash}
        >
          <Sparkles size={15} /> Tipo
        </button>

        <button
          type="button"
          className="toolbar-chip"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onOpenWikilink}
        >
          <Link2 size={15} /> [[Link]]
        </button>

        <button
          type="button"
          className={`toolbar-chip ${targetBlock.type === 'todo' ? 'active' : ''}`}
          onPointerDown={(e) => e.preventDefault()}
          onClick={onToggleTodo}
        >
          <CheckSquare size={15} /> To-do
        </button>

        <button
          type="button"
          className={`toolbar-chip ${targetBlock.type === 'h2' ? 'active' : ''}`}
          onPointerDown={(e) => e.preventDefault()}
          onClick={onToggleH2}
        >
          <Heading2 size={15} /> H2
        </button>

        <button
          type="button"
          className="toolbar-icon-btn"
          aria-label="Mover bloco acima"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onMoveUp}
        >
          <ArrowUp size={16} />
        </button>

        <button
          type="button"
          className="toolbar-icon-btn"
          aria-label="Mover bloco abaixo"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onMoveDown}
        >
          <ArrowDown size={16} />
        </button>

        {canUndo && (
          <button
            type="button"
            className="toolbar-icon-btn"
            aria-label="Desfazer"
            onPointerDown={(e) => e.preventDefault()}
            onClick={onUndo}
          >
            <Undo2 size={16} />
          </button>
        )}

        <button
          type="button"
          className="toolbar-icon-btn danger"
          aria-label="Remover bloco"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onDelete}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
