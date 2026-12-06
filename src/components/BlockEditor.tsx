import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Code2,
  Eye,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Image,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Plus,
  Sparkles,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import {
  blocksToPlainMarkdown,
  computeBacklinks,
  extractWikilinks,
  generateId,
  getPageAllTags,
  markdownToBlocks,
  pageToMarkdown,
  sanitizeSlug,
} from '../core/markdownEngine';
import { COVER_PRESETS } from '../core/starterVault';
import type { Block, BlockType, NotePage } from '../core/types';

interface BlockEditorProps {
  page: NotePage;
  allPages: NotePage[];
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onUpdatePage: (pageId: string, patch: Partial<NotePage>) => void;
  onOpenWikilink: (title: string) => void;
  onSelectPage: (pageId: string) => void;
}

const SLASH_OPTIONS: { type: BlockType; label: string; hint: string }[] = [
  { type: 'paragraph', label: 'Texto', hint: 'Parágrafo normal' },
  { type: 'h1', label: 'Título 1', hint: 'Seção principal' },
  { type: 'h2', label: 'Título 2', hint: 'Subtítulo' },
  { type: 'h3', label: 'Título 3', hint: 'Tópico menor' },
  { type: 'todo', label: 'To-do', hint: 'Checklist clicável' },
  { type: 'bullet', label: 'Lista', hint: 'Marcadores' },
  { type: 'numbered', label: 'Numerada', hint: 'Lista ordenada' },
  { type: 'quote', label: 'Citação', hint: 'Destaque lateral' },
  { type: 'callout', label: 'Callout', hint: 'Caixa com ícone' },
  { type: 'code', label: 'Código', hint: 'Bloco monoespaçado' },
  { type: 'divider', label: 'Divisor', hint: 'Linha horizontal' },
];

const EMOJI_CHOICES = ['🧠', '📝', '🕸️', '📱', '⚡', '📥', '📅', '🚀', '📚', '🎯', '💡', '🔥'];

export function BlockEditor({
  page,
  allPages,
  focusMode,
  onToggleFocusMode,
  onUpdatePage,
  onOpenWikilink,
  onSelectPage,
}: BlockEditorProps) {
  const [rawMarkdownMode, setRawMarkdownMode] = useState(false);
  const [rawDraft, setRawDraft] = useState('');
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [wikiBlockId, setWikiBlockId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const blockRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    setRawMarkdownMode(false);
    setSlashBlockId(null);
    setWikiBlockId(null);
  }, [page.id]);

  const backlinks = useMemo(() => computeBacklinks(allPages, page), [allPages, page]);
  const derivedTags = useMemo(() => getPageAllTags(page), [page]);

  const setBlocks = (nextBlocks: Block[]) => {
    onUpdatePage(page.id, { blocks: nextBlocks });
  };

  const updateBlock = (blockId: string, patch: Partial<Block>) => {
    setBlocks(page.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)));
  };

  const insertBlockAfter = (afterId: string, type: BlockType = 'paragraph') => {
    const idx = page.blocks.findIndex((b) => b.id === afterId);
    const created: Block = {
      id: generateId('blk'),
      type,
      content: '',
      checked: type === 'todo' ? false : undefined,
      calloutEmoji: type === 'callout' ? '💡' : undefined,
      language: type === 'code' ? 'typescript' : undefined,
    };
    const next = [...page.blocks];
    next.splice(idx + 1, 0, created);
    setBlocks(next);
    window.setTimeout(() => {
      blockRefs.current[created.id]?.focus();
    }, 20);
  };

  const moveBlock = (blockId: string, dir: -1 | 1) => {
    const idx = page.blocks.findIndex((b) => b.id === blockId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= page.blocks.length) return;
    const next = [...page.blocks];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setBlocks(next);
  };

  const removeBlock = (blockId: string) => {
    if (page.blocks.length <= 1) {
      updateBlock(blockId, { type: 'paragraph', content: '', checked: false });
      return;
    }
    setBlocks(page.blocks.filter((b) => b.id !== blockId));
  };

  const handleBlockChange = (block: Block, value: string) => {
    updateBlock(block.id, { content: value });
    if (value.trim().startsWith('/') && value.trim().length <= 14) {
      setSlashBlockId(block.id);
    } else if (slashBlockId === block.id) {
      setSlashBlockId(null);
    }

    if (value.endsWith('[[')) {
      setWikiBlockId(block.id);
    } else if (wikiBlockId === block.id && !value.includes('[[')) {
      setWikiBlockId(null);
    }
  };

  const applySlashType = (blockId: string, type: BlockType) => {
    const current = page.blocks.find((b) => b.id === blockId);
    const cleaned = current?.content.trim().startsWith('/')
      ? ''
      : current?.content ?? '';
    updateBlock(blockId, {
      type,
      content: cleaned,
      checked: type === 'todo' ? false : undefined,
      calloutEmoji: type === 'callout' ? '💡' : undefined,
      language: type === 'code' ? 'typescript' : undefined,
    });
    setSlashBlockId(null);
    window.setTimeout(() => blockRefs.current[blockId]?.focus(), 20);
  };

  const insertWikilink = (blockId: string, title: string) => {
    const target = page.blocks.find((b) => b.id === blockId);
    if (!target) return;
    const base = target.content.endsWith('[[')
      ? target.content.slice(0, -2)
      : target.content;
    updateBlock(blockId, { content: `${base}[[${title}]] ` });
    setWikiBlockId(null);
    window.setTimeout(() => blockRefs.current[blockId]?.focus(), 20);
  };

  const toggleMarkdownView = () => {
    if (!rawMarkdownMode) {
      setRawDraft(blocksToPlainMarkdown(page.blocks));
      setRawMarkdownMode(true);
    } else {
      const parsed = markdownToBlocks(rawDraft);
      onUpdatePage(page.id, { blocks: parsed.blocks });
      setRawMarkdownMode(false);
    }
  };

  const downloadSingleMarkdown = () => {
    const md = pageToMarkdown(page);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeSlug(page.title)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  let numberedCount = 0;

  return (
    <div className="editor-shell">
      {page.cover && page.cover !== 'none' && (
        <div className="page-cover" style={{ background: page.cover }} />
      )}

      <div className="page-header">
        <div className="page-meta-row">
          <button
            className={`pill-action ${page.isFavorite ? 'active' : ''}`}
            onClick={() => onUpdatePage(page.id, { isFavorite: !page.isFavorite })}
          >
            <Star size={13} /> {page.isFavorite ? 'Favorita' : 'Favoritar'}
          </button>

          <button
            className="pill-action"
            onClick={() => setShowCoverPicker((v) => !v)}
          >
            <Image size={13} /> Capa
          </button>

          <button
            className={`pill-action ${rawMarkdownMode ? 'active' : ''}`}
            onClick={toggleMarkdownView}
          >
            <Code2 size={13} /> {rawMarkdownMode ? 'Voltar aos Blocos' : 'Markdown'}
          </button>

          <button
            className={`pill-action ${focusMode ? 'active' : ''}`}
            onClick={onToggleFocusMode}
          >
            <Eye size={13} /> {focusMode ? 'Sair do Foco' : 'Modo Foco'}
          </button>

          <button className="pill-action" onClick={downloadSingleMarkdown}>
            <FileText size={13} /> .md
          </button>
        </div>

        {showCoverPicker && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {COVER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                className={`pill-action ${page.cover === preset.gradient ? 'active' : ''}`}
                onClick={() => {
                  onUpdatePage(page.id, { cover: preset.gradient });
                  setShowCoverPicker(false);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        <div className="page-title-row">
          <button
            className="page-emoji-btn"
            onClick={() => setShowEmojiPicker((v) => !v)}
            title="Trocar ícone"
          >
            {page.icon}
          </button>
          <input
            className="page-title-input"
            value={page.title}
            placeholder="Título da nota..."
            onChange={(e) => onUpdatePage(page.id, { title: e.target.value })}
          />
        </div>

        {showEmojiPicker && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {EMOJI_CHOICES.map((emoji) => (
              <button
                key={emoji}
                className="pill-action"
                onClick={() => {
                  onUpdatePage(page.id, { icon: emoji });
                  setShowEmojiPicker(false);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {derivedTags.length > 0 && (
          <div className="page-tags-row">
            {derivedTags.map((tag) => (
              <span key={tag} className="tag-chip">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {rawMarkdownMode ? (
        <textarea
          className="raw-md-textarea"
          value={rawDraft}
          onChange={(e) => setRawDraft(e.target.value)}
          placeholder="Escreva em Markdown puro com [[Wikilinks]] e #tags..."
        />
      ) : (
        <div className="block-list">
          {page.blocks.map((block) => {
            if (block.type === 'numbered') {
              numberedCount += 1;
            } else {
              numberedCount = 0;
            }
            const currentNumber = numberedCount;
            const wikilinks = extractWikilinks(block.content);

            return (
              <div key={block.id}>
                <div className="block-row">
                  <div className="block-controls">
                    <button
                      className="block-mini-btn"
                      title="Trocar tipo (/)"
                      onClick={() =>
                        setSlashBlockId((prev) => (prev === block.id ? null : block.id))
                      }
                    >
                      <Sparkles size={12} />
                    </button>
                    <button
                      className="block-mini-btn"
                      title="Inserir bloco abaixo"
                      onClick={() => insertBlockAfter(block.id)}
                    >
                      <Plus size={12} />
                    </button>
                    <button
                      className="block-mini-btn"
                      title="Mover para cima"
                      onClick={() => moveBlock(block.id, -1)}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      className="block-mini-btn"
                      title="Mover para baixo"
                      onClick={() => moveBlock(block.id, 1)}
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      className="block-mini-btn"
                      title="Remover bloco"
                      onClick={() => removeBlock(block.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  {block.type === 'todo' && (
                    <button
                      className="block-prefix"
                      onClick={() => updateBlock(block.id, { checked: !block.checked })}
                    >
                      {block.checked ? (
                        <CheckSquare size={18} color="var(--cortex-accent)" />
                      ) : (
                        <Square size={18} />
                      )}
                    </button>
                  )}

                  {block.type === 'bullet' && <span className="block-prefix">•</span>}
                  {block.type === 'numbered' && (
                    <span className="block-prefix">{currentNumber}.</span>
                  )}

                  {block.type === 'divider' ? (
                    <div className="block-divider-line" />
                  ) : block.type === 'callout' ? (
                    <div className="block-callout-wrap">
                      <span style={{ fontSize: 18 }}>{block.calloutEmoji || '💡'}</span>
                      <textarea
                        ref={(el) => {
                          blockRefs.current[block.id] = el;
                        }}
                        rows={Math.max(1, block.content.split('\n').length)}
                        className="block-input"
                        value={block.content}
                        placeholder="Escreva um callout..."
                        onChange={(e) => handleBlockChange(block, e.target.value)}
                      />
                    </div>
                  ) : block.type === 'quote' ? (
                    <div className="block-quote-wrap">
                      <textarea
                        ref={(el) => {
                          blockRefs.current[block.id] = el;
                        }}
                        rows={Math.max(1, block.content.split('\n').length)}
                        className="block-input"
                        value={block.content}
                        placeholder="Citação..."
                        onChange={(e) => handleBlockChange(block, e.target.value)}
                      />
                    </div>
                  ) : block.type === 'code' ? (
                    <div className="block-code-wrap">
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                        {block.language || 'code'}
                      </div>
                      <textarea
                        ref={(el) => {
                          blockRefs.current[block.id] = el;
                        }}
                        rows={Math.max(2, block.content.split('\n').length)}
                        className="block-input"
                        value={block.content}
                        placeholder="// código..."
                        onChange={(e) => handleBlockChange(block, e.target.value)}
                      />
                    </div>
                  ) : (
                    <textarea
                      ref={(el) => {
                        blockRefs.current[block.id] = el;
                      }}
                      rows={Math.max(1, block.content.split('\n').length)}
                      className={`block-input ${block.type} ${
                        block.type === 'todo' && block.checked ? 'todo-done' : ''
                      }`}
                      value={block.content}
                      placeholder="Digite '/' para blocos ou '[[' para linkar notas..."
                      onChange={(e) => handleBlockChange(block, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && block.type !== 'paragraph') {
                          e.preventDefault();
                          insertBlockAfter(block.id, block.type);
                        }
                      }}
                    />
                  )}
                </div>

                {wikilinks.length > 0 && (
                  <div className="wikilink-pills">
                    {wikilinks.map((targetTitle) => (
                      <button
                        key={targetTitle}
                        className="wikilink-pill"
                        onClick={() => onOpenWikilink(targetTitle)}
                      >
                        <Link2 size={12} /> [[{targetTitle}]]
                      </button>
                    ))}
                  </div>
                )}

                {slashBlockId === block.id && (
                  <div className="floating-menu">
                    {SLASH_OPTIONS.map((opt) => (
                      <button
                        key={opt.type}
                        className="floating-menu-btn"
                        onClick={() => applySlashType(block.id, opt.type)}
                      >
                        {opt.type === 'h1' && <Heading1 size={14} />}
                        {opt.type === 'h2' && <Heading2 size={14} />}
                        {opt.type === 'h3' && <Heading3 size={14} />}
                        {opt.type === 'bullet' && <List size={14} />}
                        {opt.type === 'numbered' && <ListOrdered size={14} />}
                        {opt.type === 'quote' && <MessageSquareQuote size={14} />}
                        {opt.type === 'divider' && <Minus size={14} />}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {wikiBlockId === block.id && (
                  <div className="floating-menu">
                    {allPages
                      .filter((candidate) => candidate.id !== page.id)
                      .slice(0, 8)
                      .map((candidate) => (
                        <button
                          key={candidate.id}
                          className="floating-menu-btn"
                          onClick={() => insertWikilink(block.id, candidate.title)}
                        >
                          <span>{candidate.icon}</span>
                          <span>{candidate.title}</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            );
          })}

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button
              className="btn-secondary"
              onClick={() =>
                insertBlockAfter(page.blocks[page.blocks.length - 1].id, 'paragraph')
              }
            >
              <Plus size={14} /> Novo Bloco
            </button>
            <button
              className="btn-secondary"
              onClick={() =>
                insertBlockAfter(page.blocks[page.blocks.length - 1].id, 'todo')
              }
            >
              <CheckSquare size={14} /> + Tarefa
            </button>
          </div>
        </div>
      )}

      <div className="backlinks-panel">
        <div className="backlinks-title">
          <Link2 size={14} /> Backlinks ({backlinks.length})
        </div>
        {backlinks.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Nenhuma outra nota cita [[{page.title}]] ainda.
          </div>
        ) : (
          backlinks.map((ref) => (
            <button
              key={`${ref.sourcePageId}-${ref.blockId}`}
              className="backlink-card"
              onClick={() => onSelectPage(ref.sourcePageId)}
            >
              <div style={{ fontWeight: 600, fontSize: 14 }}>
                {ref.sourceIcon} {ref.sourceTitle}
              </div>
              <div className="backlink-snippet">{ref.snippet}</div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
