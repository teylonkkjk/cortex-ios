import { describe, expect, it } from 'vitest';
import {
  buildGraphData,
  computeBacklinks,
  extractTags,
  extractWikilinks,
  markdownToBlocks,
  pageToMarkdown,
} from '../markdownEngine';
import { createStarterVault } from '../starterVault';
import { exportVaultJson, parseVaultJson } from '../storage';
import { createMarkdownVaultZip } from '../zipVault';

describe('Cortex Notion + Obsidian Core Engine', () => {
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
    expect(md).toContain('- [x] Digite / em qualquer bloco');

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

  it('builds a valid PKZIP archive containing Markdown files for all pages', () => {
    const vault = createStarterVault();
    const zipBytes = createMarkdownVaultZip(vault.pages);

    expect(zipBytes[0]).toBe(0x50); // P
    expect(zipBytes[1]).toBe(0x4b); // K
    expect(zipBytes[2]).toBe(0x03);
    expect(zipBytes[3]).toBe(0x04);

    const text = new TextDecoder().decode(zipBytes);
    expect(text).toContain('notes/bem-vindo-ao-cortex.md');
    expect(text).toContain('daily-notes/');
  });

  it('serializes and parses full vault JSON backup and rejects malformed input', () => {
    const vault = createStarterVault();
    const json = exportVaultJson(vault);
    const restored = parseVaultJson(json);

    expect(restored.pages.length).toBe(vault.pages.length);
    expect(restored.collections.length).toBe(vault.collections.length);
    expect(() => parseVaultJson('{"invalid":true}')).toThrow();
  });
});
