import { CheckSquare, Link2, Square } from 'lucide-react';
import { extractWikilinks } from '../../domain/markdown';
import type { Block } from '../../domain/types';
import { AutoResizeTextarea } from '../../ui/AutoResizeTextarea';

interface BlockItemProps {
  block: Block;
  numberedIndex: number;
  isFocused: boolean;
  registerRef: (el: HTMLTextAreaElement | null) => void;
  onFocus: () => void;
  onChange: (value: string) => void;
  onToggleChecked: () => void;
  onEnterKey: () => void;
  onOpenWikilink: (title: string) => void;
}

export function BlockItem({
  block,
  numberedIndex,
  isFocused,
  registerRef,
  onFocus,
  onChange,
  onToggleChecked,
  onEnterKey,
  onOpenWikilink,
}: BlockItemProps) {
  const wikilinks = extractWikilinks(block.content);

  const sharedInputProps = {
    ref: registerRef,
    value: block.content,
    onFocus,
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value),
    onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey && block.type !== 'paragraph' && block.type !== 'code') {
        e.preventDefault();
        onEnterKey();
      }
    },
  };

  return (
    <div className="block-wrapper">
      <div className={`block-row ${isFocused ? 'focused' : ''}`}>
        {block.type === 'todo' && (
          <button
            type="button"
            className="block-checkbox-btn"
            aria-label={block.checked ? 'Desmarcar tarefa' : 'Marcar tarefa'}
            onClick={onToggleChecked}
          >
            {block.checked ? (
              <CheckSquare size={20} color="var(--cortex-accent)" />
            ) : (
              <Square size={20} />
            )}
          </button>
        )}

        {block.type === 'bullet' && <span className="block-prefix">•</span>}
        {block.type === 'numbered' && (
          <span className="block-prefix">{numberedIndex}.</span>
        )}

        {block.type === 'divider' ? (
          <button
            type="button"
            className="block-divider-hit"
            onClick={onFocus}
            aria-label="Selecionar divisor"
          >
            <span className="block-divider-line" />
          </button>
        ) : block.type === 'callout' ? (
          <div className="block-callout-wrap">
            <span className="block-callout-emoji">{block.calloutEmoji || '💡'}</span>
            <AutoResizeTextarea
              className="block-input"
              placeholder="Escreva um destaque..."
              {...sharedInputProps}
            />
          </div>
        ) : block.type === 'quote' ? (
          <div className="block-quote-wrap">
            <AutoResizeTextarea
              className="block-input"
              placeholder="Citação..."
              {...sharedInputProps}
            />
          </div>
        ) : block.type === 'code' ? (
          <div className="block-code-wrap">
            <div className="block-code-lang">{block.language || 'code'}</div>
            <AutoResizeTextarea
              className="block-input mono"
              placeholder="// código..."
              spellCheck={false}
              {...sharedInputProps}
            />
          </div>
        ) : (
          <AutoResizeTextarea
            className={`block-input ${block.type} ${
              block.type === 'todo' && block.checked ? 'todo-done' : ''
            }`}
            placeholder="Escreva ou toque em Tipo / [[Link]]..."
            {...sharedInputProps}
          />
        )}
      </div>

      {wikilinks.length > 0 && (
        <div className="wikilink-pills">
          {wikilinks.map((targetTitle) => (
            <button
              key={targetTitle}
              type="button"
              className="wikilink-pill"
              onClick={() => onOpenWikilink(targetTitle)}
            >
              <Link2 size={12} /> [[{targetTitle}]]
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
