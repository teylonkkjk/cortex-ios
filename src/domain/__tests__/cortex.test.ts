import { describe, expect, it } from 'vitest';
import {
  buildGraphData,
  computeBacklinks,
  extractTags,
  extractWikilinks,
  markdownToBlocks,
  pageToMarkdown,
} from '../markdown';
import { createStarterVault } from '../starterVault';
import { buildPageTree, collectTagCounts, filterPages } from '../tree';
import { createInitialHistoryState, historyReducer } from '../vaultReducer';
import { createMarkdownVaultZip } from '../zipVault';
import { exportVaultJson, hashPin, parseVaultJson } from '../../services/persistence';

describe('Cortex Domain & Architecture Suite', () => {
  it('extracts wikilinks including aliases and headings cleanly', () => {
    const links = extractWikilinks(
      'Veja [[Arquitetura do Segundo Cérebro|Segundo Cérebro]] e [[Roadmap iOS 2026#Marcos]] e [[Arquitetura do Segundo Cérebro]].'
    );
    expect(links).toEqual(['Arquitetura do Segundo Cérebro', 'Roadmap iOS 2026']);
  });

  it('extracts lowercase unique hashtags without punctuation noise', () => {
    const tags = extractTags('Notas #iOS #Swift #obsidian-style #ios');
    expect(tags).toEqual(['ios', 'swift', 'obsidian-style']);
  });

  it('round-trips a note page between blocks and Markdown with frontmatter', () => {
    const vault = createStarterVault();
    const welcome = vault.pages[0];
    const md = pageToMarkdown(welcome);

    expect(md).toContain('title: "Bem-vindo ao Cortex"');
    expect(md).toContain('- [x] Use a barra rápida');

    const parsed = markdownToBlocks(md);
    expect(parsed.title).toBe('Bem-vindo ao Cortex');
    expect(parsed.blocks.some((b) => b.type === 'todo' && b.checked === true)).toBe(true);
    expect(parsed.blocks.some((b) => b.type === 'callout')).toBe(true);
  });

  it('computes backlinks and bidirectional graph edges accurately', () => {
    const vault = createStarterVault();
    const secondBrain = vault.pages.find((p) => p.id === 'page-second-brain')!;
    const backlinks = computeBacklinks(vault.pages, secondBrain);

    expect(backlinks.length).toBeGreaterThanOrEqual(2);
    expect(backlinks.some((b) => b.sourcePageId === 'page-welcome')).toBe(true);

    const graph = buildGraphData(vault.pages);
    expect(graph.nodes.length).toBe(vault.pages.length);
    expect(graph.edges.length).toBeGreaterThanOrEqual(4);
  });

  it('builds hierarchical page tree safely even if cycles exist', () => {
    const vault = createStarterVault();
    const tree = buildPageTree(vault.pages);
    const welcomeNode = tree.find((n) => n.page.id === 'page-welcome');
    expect(welcomeNode).toBeDefined();
    expect(welcomeNode!.children.some((c) => c.page.id === 'page-shortcuts')).toBe(true);

    const cyclic = vault.pages.map((p) =>
      p.id === 'page-welcome' ? { ...p, parentId: 'page-shortcuts' } : p
    );
    const safeTree = buildPageTree(cyclic);
    const flattenCount = (nodes: typeof safeTree): number =>
      nodes.reduce((acc, n) => acc + 1 + flattenCount(n.children), 0);
    expect(flattenCount(safeTree)).toBe(cyclic.length);

    expect(collectTagCounts(vault.pages).length).toBeGreaterThan(0);
    expect(filterPages(vault.pages, 'Roadmap', null).length).toBeGreaterThanOrEqual(1);
  });

  it('supports vaultReducer mutations and Undo/Redo history stack', () => {
    let state = createInitialHistoryState(createStarterVault());
    const initialCount = state.present.pages.length;

    state = historyReducer(state, {
      type: 'CREATE_PAGE',
      options: { id: 'page-test', title: 'Nota Teste' },
    });
    expect(state.present.pages.length).toBe(initialCount + 1);
    expect(state.present.activePageId).toBe('page-test');

    state = historyReducer(state, {
      type: 'INSERT_BLOCK_AFTER',
      pageId: 'page-test',
      afterBlockId: state.present.pages[0].blocks[0].id,
      blockType: 'todo',
      newBlockId: 'blk-todo-test',
    });
    expect(state.present.pages[0].blocks.length).toBe(2);

    state = historyReducer(state, {
      type: 'MOVE_BLOCK',
      pageId: 'page-test',
      blockId: 'blk-todo-test',
      direction: -1,
    });
    expect(state.present.pages[0].blocks[0].id).toBe('blk-todo-test');

    state = historyReducer(state, { type: 'UNDO' });
    expect(state.present.pages[0].blocks[1].id).toBe('blk-todo-test');

    state = historyReducer(state, { type: 'REDO' });
    expect(state.present.pages[0].blocks[0].id).toBe('blk-todo-test');

    state = historyReducer(state, { type: 'DELETE_PAGE', pageId: 'page-welcome' });
    const shortcuts = state.present.pages.find((p) => p.id === 'page-shortcuts');
    expect(shortcuts?.parentId).toBeNull();
  });

  it('supports customizable database statuses, simple task toggle and collection deletion', () => {
    let state = createInitialHistoryState(createStarterVault());

    state = historyReducer(state, {
      type: 'CREATE_COLLECTION',
      title: 'Mercado Semanal',
      mode: 'tasks',
      statuses: ['Comprar', 'No carrinho'],
    });
    const marketColId = state.present.activeCollectionId;
    const marketCol = state.present.collections.find((c) => c.id === marketColId)!;
    expect(marketCol.statuses).toEqual(['Comprar', 'No carrinho']);

    state = historyReducer(state, {
      type: 'ADD_RECORD',
      collectionId: marketColId,
      input: {
        title: 'Café em grãos',
        status: 'Comprar',
        priority: 'Alta',
        dueDate: '2026-12-06',
        tags: ['casa'],
        notes: '',
      },
    });
    const addedRec = state.present.records[0];
    expect(addedRec.status).toBe('Comprar');

    state = historyReducer(state, {
      type: 'TOGGLE_RECORD_DONE',
      recordId: addedRec.id,
    });
    expect(state.present.records.find((r) => r.id === addedRec.id)?.status).toBe('No carrinho');

    state = historyReducer(state, {
      type: 'TOGGLE_RECORD_DONE',
      recordId: addedRec.id,
    });
    expect(state.present.records.find((r) => r.id === addedRec.id)?.status).toBe('Comprar');

    state = historyReducer(state, {
      type: 'UPDATE_COLLECTION',
      collectionId: marketColId,
      patch: { statuses: ['Pendente', 'Finalizado'] },
      statusRenames: { Comprar: 'Pendente', 'No carrinho': 'Finalizado' },
    });
    expect(state.present.records.find((r) => r.id === addedRec.id)?.status).toBe('Pendente');

    state = historyReducer(state, {
      type: 'UPDATE_COLLECTION',
      collectionId: marketColId,
      patch: { statuses: ['Aberto', 'Concluído'] },
    });
    expect(state.present.records.find((r) => r.id === addedRec.id)?.status).toBe('Aberto');

    state = historyReducer(state, {
      type: 'DELETE_COLLECTION',
      collectionId: marketColId,
    });
    expect(state.present.collections.some((c) => c.id === marketColId)).toBe(false);
    expect(state.present.records.some((r) => r.collectionId === marketColId)).toBe(false);
  });

  it('builds a valid PKZIP archive containing Markdown files for all pages', () => {
    const vault = createStarterVault();
    const zipBytes = createMarkdownVaultZip(vault.pages);

    expect(zipBytes[0]).toBe(0x50);
    expect(zipBytes[1]).toBe(0x4b);
    expect(zipBytes[2]).toBe(0x03);
    expect(zipBytes[3]).toBe(0x04);

    const text = new TextDecoder().decode(zipBytes);
    expect(text).toContain('notes/bem-vindo-ao-cortex.md');
    expect(text).toContain('daily-notes/');
  });

  it('migrates legacy vault collections missing statuses and validates JSON backups', () => {
    const vault = createStarterVault();
    const legacyRaw = JSON.stringify({
      ...vault,
      collections: [
        {
          id: 'legacy-1',
          title: 'Legado',
          icon: '📁',
          description: 'Sem campo statuses',
        },
      ],
    });
    const migrated = parseVaultJson(legacyRaw);
    expect(migrated.collections[0].statuses.length).toBeGreaterThanOrEqual(2);
    expect(migrated.collections[0].mode).toBe('project');

    const json = exportVaultJson(vault);
    const restored = parseVaultJson(json);
    expect(restored.pages.length).toBe(vault.pages.length);
    expect(hashPin('1234')).toBe(hashPin('1234'));
    expect(hashPin('1234')).not.toBe(hashPin('4321'));
    expect(() => parseVaultJson('{"invalid":true}')).toThrow();
  });
});
