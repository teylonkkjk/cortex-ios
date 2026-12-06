import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Link2,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Plus,
} from 'lucide-react';
import {
  blocksToPlainMarkdown,
  computeBacklinks,
  generateId,
  getPageAllTags,
  markdownToBlocks,
} from '../../domain/markdown';
import type { BlockType, NotePage } from '../../domain/types';
import { useCortex } from '../../state/CortexContext';
import { BottomSheet } from '../../ui/BottomSheet';
import { BlockItem } from './BlockItem';
import { EditorToolbar } from './EditorToolbar';
import { PageActionsSheet } from './PageActionsSheet';

const SLASH_OPTIONS: { type: BlockType; label: string; hint: string }[] = [
  { type: 'paragraph', label: 'Texto', hint: 'Parágrafo simples' },
  { type: 'h1', label: 'Título 1', hint: 'Seção principal' },
  { type: 'h2', label: 'Título 2', hint: 'Subtítulo' },
  { type: 'h3', label: 'Título 3', hint: 'Tópico menor' },
  { type: 'todo', label: 'To-do', hint: 'Checklist interativo' },
  { type: 'bullet', label: 'Lista', hint: 'Marcadores' },
  { type: 'numbered', label: 'Numerada', hint: 'Lista ordenada' },
  { type: 'quote', label: 'Citação', hint: 'Bloco com barra lateral' },
  { type: 'callout', label: 'Callout', hint: 'Caixa com emoji' },
  { type: 'code', label: 'Código', hint: 'Bloco monoespaçado' },
  { type: 'divider', label: 'Divisor', hint: 'Linha separadora' },
];

interface BlockEditorProps {
  page: NotePage;
  actionsOpen: boolean;
  onOpenActions: () => void;
  onCloseActions: () => void;
}

export function BlockEditor({
  page,
  actionsOpen,
  onOpenActions,
  onCloseActions,
}: BlockEditorProps) {
  const { vault, canUndo, dispatch, undo, showToast } = useCortex();
  const [rawMarkdownMode, setRawMarkdownMode] = useState(false);
  const [rawDraft, setRawDraft] = useState('');
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [slashSheetOpen, setSlashSheetOpen] = useState(false);
  const [wikiSheetOpen, setWikiSheetOpen] = useState(false);
  const [backlinksExpanded, setBacklinksExpanded] = useState(true);
  const blockRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    setRawMarkdownMode(false);
    setFocusedBlockId(null);
    setSlashSheetOpen(false);
    setWikiSheetOpen(false);
  }, [page.id]);

  const backlinks = useMemo(
    () => computeBacklinks(vault.pages, page),
    [vault.pages, page]
  );
  const derivedTags = useMemo(() => getPageAllTags(page), [page]);
  const parentPage = useMemo(
    () => (page.parentId ? vault.pages.find((p) => p.id === page.parentId) : undefined),
    [page.parentId, vault.pages]
  );

  const targetBlock = useMemo(
    () =>
      page.blocks.find((b) => b.id === focusedBlockId) ??
      page.blocks[page.blocks.length - 1],
    [page.blocks, focusedBlockId]
  );

  const focusBlockAfterTick = (blockId: string) => {
    setFocusedBlockId(blockId);
    window.setTimeout(() => {
      blockRefs.current[blockId]?.focus();
    }, 30);
  };

  const handleInsertAfter = (afterBlockId: string, blockType: BlockType = 'paragraph') => {
    const newId = generateId('blk');
    dispatch({
      type: 'INSERT_BLOCK_AFTER',
      pageId: page.id,
      afterBlockId,
      blockType,
      newBlockId: newId,
    });
    focusBlockAfterTick(newId);
  };

  const handleBlockChange = (blockId: string, value: string) => {
    dispatch({
      type: 'UPDATE_BLOCK',
      pageId: page.id,
      blockId,
      patch: { content: value },
    });

    const trimmed = value.trim();
    if (trimmed === '/') {
      setFocusedBlockId(blockId);
      setSlashSheetOpen(true);
    } else if (value.endsWith('[[')) {
      setFocusedBlockId(blockId);
      setWikiSheetOpen(true);
    }
  };

  const handleApplyBlockType = (type: BlockType) => {
    const targetId = focusedBlockId ?? page.blocks[page.blocks.length - 1]?.id;
    if (!targetId) return;
    const current = page.blocks.find((b) => b.id === targetId);
    const cleaned = current?.content.trim() === '/' ? '' : current?.content ?? '';
    dispatch({
      type: 'UPDATE_BLOCK',
      pageId: page.id,
      blockId: targetId,
      patch: {
        type,
        content: cleaned,
        checked: type === 'todo' ? false : undefined,
        calloutEmoji: type === 'callout' ? '💡' : undefined,
        language: type === 'code' ? 'typescript' : undefined,
      },
    });
    setSlashSheetOpen(false);
    focusBlockAfterTick(targetId);
  };

  const handleInsertWikilink = (targetTitle: string) => {
    const targetId = focusedBlockId ?? page.blocks[page.blocks.length - 1]?.id;
    if (!targetId) return;
    const current = page.blocks.find((b) => b.id === targetId);
    if (!current) return;
    const base = current.content.endsWith('[[')
      ? current.content.slice(0, -2)
      : current.content;
    dispatch({
      type: 'UPDATE_BLOCK',
      pageId: page.id,
      blockId: targetId,
      patch: { content: `${base}[[${targetTitle}]] ` },
    });
    setWikiSheetOpen(false);
    focusBlockAfterTick(targetId);
  };

  const toggleMarkdownMode = () => {
    if (!rawMarkdownMode) {
      setRawDraft(blocksToPlainMarkdown(page.blocks));
      setRawMarkdownMode(true);
      setFocusedBlockId(null);
    } else {
      const parsed = markdownToBlocks(rawDraft);
      dispatch({
        type: 'REPLACE_PAGE_BLOCKS',
        pageId: page.id,
        blocks: parsed.blocks,
      });
      setRawMarkdownMode(false);
    }
  };

  let numberedCount = 0;

  return (
    <div className="editor-page-wrap">
      <div className="editor-scroll">
        <div className="editor-shell">
          {page.cover && page.cover !== 'none' && (
            <div className="page-cover" style={{ background: page.cover }} />
          )}

          <div className="page-header">
            {parentPage && (
              <button
                type="button"
                className="breadcrumb-pill"
                onClick={() => dispatch({ type: 'SELECT_PAGE', pageId: parentPage.id })}
              >
                {parentPage.icon} {parentPage.title} /
              </button>
            )}

            {(rawMarkdownMode || vault.settings.focusMode) && (
              <div className="mode-status-strip">
                {rawMarkdownMode && (
                  <button
                    type="button"
                    className="pill-action active"
                    onClick={toggleMarkdownMode}
                  >
                    <Code2 size={13} /> Markdown Ativo · Salvar Blocos
                  </button>
                )}
                {vault.settings.focusMode && (
                  <button
                    type="button"
                    className="pill-action active"
                    onClick={() =>
                      dispatch({ type: 'UPDATE_SETTINGS', patch: { focusMode: false } })
                    }
                  >
                    <Eye size={13} /> Sair do Foco
                  </button>
                )}
              </div>
            )}

            <div className="page-title-row">
              <button
                type="button"
                className="page-emoji-btn"
                onClick={onOpenActions}
                title="Opções da nota"
              >
                {page.icon}
              </button>
              <input
                className="page-title-input"
                value={page.title}
                placeholder="Sem título..."
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_PAGE',
                    pageId: page.id,
                    patch: { title: e.target.value },
                  })
                }
              />
            </div>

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

                return (
                  <BlockItem
                    key={block.id}
                    block={block}
                    numberedIndex={currentNumber}
                    isFocused={focusedBlockId === block.id}
                    registerRef={(el) => {
                      blockRefs.current[block.id] = el;
                    }}
                    onFocus={() => setFocusedBlockId(block.id)}
                    onChange={(value) => handleBlockChange(block.id, value)}
                    onToggleChecked={() =>
                      dispatch({
                        type: 'UPDATE_BLOCK',
                        pageId: page.id,
                        blockId: block.id,
                        patch: { checked: !block.checked },
                      })
                    }
                    onEnterKey={() => handleInsertAfter(block.id, block.type)}
                    onOpenWikilink={(title) =>
                      dispatch({ type: 'OPEN_OR_CREATE_WIKILINK', title })
                    }
                  />
                );
              })}

              <button
                type="button"
                className="add-block-area"
                onClick={() => {
                  const last = page.blocks[page.blocks.length - 1];
                  if (last) handleInsertAfter(last.id, 'paragraph');
                }}
              >
                <Plus size={16} /> Toque para adicionar um bloco
              </button>
            </div>
          )}

          <div className="backlinks-panel">
            <button
              type="button"
              className="backlinks-toggle"
              onClick={() => setBacklinksExpanded((v) => !v)}
            >
              <span className="backlinks-title">
                <Link2 size={14} /> Backlinks ({backlinks.length})
              </span>
              {backlinksExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>

            {backlinksExpanded && (
              <div className="backlinks-body">
                {backlinks.length === 0 ? (
                  <div className="muted-copy">
                    Nenhuma outra nota cita [[{page.title}]] ainda.
                  </div>
                ) : (
                  backlinks.map((ref) => (
                    <button
                      key={`${ref.sourcePageId}-${ref.blockId}`}
                      type="button"
                      className="backlink-card"
                      onClick={() =>
                        dispatch({ type: 'SELECT_PAGE', pageId: ref.sourcePageId })
                      }
                    >
                      <div className="backlink-source">
                        {ref.sourceIcon} {ref.sourceTitle}
                      </div>
                      <div className="backlink-snippet">{ref.snippet}</div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {!rawMarkdownMode && (
        <EditorToolbar
          targetBlock={targetBlock}
          canUndo={canUndo}
          onUndo={undo}
          onOpenSlash={() => setSlashSheetOpen(true)}
          onOpenWikilink={() => setWikiSheetOpen(true)}
          onToggleTodo={() =>
            handleApplyBlockType(targetBlock?.type === 'todo' ? 'paragraph' : 'todo')
          }
          onToggleH2={() =>
            handleApplyBlockType(targetBlock?.type === 'h2' ? 'paragraph' : 'h2')
          }
          onMoveUp={() =>
            targetBlock &&
            dispatch({
              type: 'MOVE_BLOCK',
              pageId: page.id,
              blockId: targetBlock.id,
              direction: -1,
            })
          }
          onMoveDown={() =>
            targetBlock &&
            dispatch({
              type: 'MOVE_BLOCK',
              pageId: page.id,
              blockId: targetBlock.id,
              direction: 1,
            })
          }
          onAddBelow={() => targetBlock && handleInsertAfter(targetBlock.id, 'paragraph')}
          onDelete={() => {
            if (!targetBlock) return;
            dispatch({
              type: 'REMOVE_BLOCK',
              pageId: page.id,
              blockId: targetBlock.id,
            });
            setFocusedBlockId(null);
            showToast('Bloco removido', { label: 'Desfazer', onClick: undo });
          }}
        />
      )}

      <PageActionsSheet
        open={actionsOpen}
        onClose={onCloseActions}
        page={page}
        rawMarkdownMode={rawMarkdownMode}
        onToggleMarkdownMode={toggleMarkdownMode}
      />

      <BottomSheet
        open={slashSheetOpen}
        onClose={() => setSlashSheetOpen(false)}
        title="Transformar Bloco"
      >
        <div className="slash-sheet-grid">
          {SLASH_OPTIONS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              className={`slash-tile ${targetBlock?.type === opt.type ? 'active' : ''}`}
              onClick={() => handleApplyBlockType(opt.type)}
            >
              <span className="slash-tile-title">
                {opt.type === 'h1' && <Heading1 size={15} />}
                {opt.type === 'h2' && <Heading2 size={15} />}
                {opt.type === 'h3' && <Heading3 size={15} />}
                {opt.type === 'bullet' && <List size={15} />}
                {opt.type === 'numbered' && <ListOrdered size={15} />}
                {opt.type === 'quote' && <MessageSquareQuote size={15} />}
                {opt.type === 'divider' && <Minus size={15} />}
                <span>{opt.label}</span>
              </span>
              <span className="slash-tile-hint">{opt.hint}</span>
            </button>
          ))}
        </div>
      </BottomSheet>

      <BottomSheet
        open={wikiSheetOpen}
        onClose={() => setWikiSheetOpen(false)}
        title="Conectar [[Wikilink]]"
      >
        <div className="sheet-stack">
          {vault.pages
            .filter((candidate) => candidate.id !== page.id)
            .map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className="sheet-list-row"
                onClick={() => handleInsertWikilink(candidate.title)}
              >
                <span>
                  {candidate.icon} {candidate.title}
                </span>
                <span className="muted-badge">{candidate.blocks.length} blocos</span>
              </button>
            ))}
        </div>
      </BottomSheet>
    </div>
  );
}
