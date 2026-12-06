import type { BacklinkRef, Block, BlockType, GraphEdge, GraphNode, NotePage } from './types';

let idCounter = 0;

export function generateId(prefix = 'id'): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${rand}`;
}

export function formatDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeTitle(value: string): string {
  return value.trim().toLowerCase();
}

export function extractWikilinks(text: string): string[] {
  const links: string[] = [];
  const seen = new Set<string>();
  const regex = /\[\[([^[\]|#]+)(?:#[^[\]|]+)?(?:\|[^[\]]+)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[1].trim();
    if (!raw) continue;
    const key = normalizeTitle(raw);
    if (!seen.has(key)) {
      seen.add(key);
      links.push(raw);
    }
  }
  return links;
}

export function extractTags(text: string): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  const regex = /(?:^|[\s(])#([a-zA-Z0-9_\-\u00C0-\u024F]{1,40})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const tag = match[1].toLowerCase();
    if (!seen.has(tag)) {
      seen.add(tag);
      tags.push(tag);
    }
  }
  return tags;
}

export function getPageAllTags(page: NotePage): string[] {
  const merged = new Set<string>(page.tags.map((t) => t.toLowerCase()));
  for (const block of page.blocks) {
    if (block.type === 'code') continue;
    for (const tag of extractTags(block.content)) {
      merged.add(tag);
    }
  }
  return Array.from(merged);
}

export function getPageWikilinks(page: NotePage): string[] {
  const links: string[] = [];
  const seen = new Set<string>();
  for (const block of page.blocks) {
    for (const link of extractWikilinks(block.content)) {
      const key = normalizeTitle(link);
      if (!seen.has(key)) {
        seen.add(key);
        links.push(link);
      }
    }
  }
  return links;
}

export function blockToMarkdown(block: Block, numberedIndex = 1): string {
  switch (block.type) {
    case 'h1':
      return `# ${block.content}`;
    case 'h2':
      return `## ${block.content}`;
    case 'h3':
      return `### ${block.content}`;
    case 'todo':
      return `- [${block.checked ? 'x' : ' '}] ${block.content}`;
    case 'bullet':
      return `- ${block.content}`;
    case 'numbered':
      return `${numberedIndex}. ${block.content}`;
    case 'quote':
      return `> ${block.content.replace(/\n/g, '\n> ')}`;
    case 'callout': {
      const emoji = block.calloutEmoji || '💡';
      return `> [!NOTE] ${emoji}\n> ${block.content.replace(/\n/g, '\n> ')}`;
    }
    case 'code': {
      const lang = block.language || 'text';
      return `\`\`\`${lang}\n${block.content}\n\`\`\``;
    }
    case 'divider':
      return '---';
    case 'paragraph':
    default:
      return block.content;
  }
}

export function pageToMarkdown(page: NotePage): string {
  const tags = getPageAllTags(page);
  const frontmatter = [
    '---',
    `title: "${page.title.replace(/"/g, '\\"')}"`,
    `icon: "${page.icon}"`,
    `tags: [${tags.map((t) => `"${t}"`).join(', ')}]`,
    `updated: "${new Date(page.updatedAt).toISOString()}"`,
    '---',
    '',
  ];

  const body = blocksToPlainMarkdown(page.blocks);
  return `${frontmatter.join('\n')}${body}`.trimEnd() + '\n';
}

export function blocksToPlainMarkdown(blocks: Block[]): string {
  let numberedRun = 0;
  const lines: string[] = [];
  for (const block of blocks) {
    if (block.type === 'numbered') {
      numberedRun += 1;
    } else {
      numberedRun = 0;
    }
    lines.push(blockToMarkdown(block, numberedRun));
  }
  return lines.join('\n\n');
}

export function createEmptyBlock(
  type: BlockType = 'paragraph',
  content = '',
  extra?: Partial<Pick<Block, 'checked' | 'calloutEmoji' | 'language'>>
): Block {
  return {
    id: generateId('blk'),
    type,
    content,
    checked: type === 'todo' ? (extra?.checked ?? false) : undefined,
    calloutEmoji: type === 'callout' ? (extra?.calloutEmoji ?? '💡') : undefined,
    language: type === 'code' ? (extra?.language ?? 'typescript') : undefined,
  };
}

export function markdownToBlocks(markdown: string): {
  title?: string;
  icon?: string;
  tags?: string[];
  blocks: Block[];
} {
  let body = markdown.replace(/\r\n/g, '\n');
  let title: string | undefined;
  let icon: string | undefined;
  let tags: string[] | undefined;

  if (body.startsWith('---\n')) {
    const endIdx = body.indexOf('\n---\n', 4);
    if (endIdx !== -1) {
      const fmRaw = body.slice(4, endIdx);
      body = body.slice(endIdx + 5);
      for (const line of fmRaw.split('\n')) {
        const titleMatch = /^title:\s*"?(.+?)"?\s*$/.exec(line);
        if (titleMatch) title = titleMatch[1].replace(/\\"/g, '"');
        const iconMatch = /^icon:\s*"?(.+?)"?\s*$/.exec(line);
        if (iconMatch) icon = iconMatch[1];
        const tagsMatch = /^tags:\s*\[(.*)\]\s*$/.exec(line);
        if (tagsMatch) {
          tags = tagsMatch[1]
            .split(',')
            .map((part) => part.trim().replace(/^["']|["']$/g, '').toLowerCase())
            .filter(Boolean);
        }
      }
    }
  }

  const lines = body.split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(createEmptyBlock('code', codeLines.join('\n'), { language: lang }));
      continue;
    }

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      blocks.push(createEmptyBlock('divider', ''));
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push(createEmptyBlock('h3', trimmed.slice(4)));
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push(createEmptyBlock('h2', trimmed.slice(3)));
      i += 1;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      const h1Text = trimmed.slice(2);
      if (!title && blocks.length === 0) {
        title = h1Text;
      } else {
        blocks.push(createEmptyBlock('h1', h1Text));
      }
      i += 1;
      continue;
    }

    const todoMatch = /^[-*]\s+\[([ xX])\]\s+(.*)$/.exec(trimmed);
    if (todoMatch) {
      blocks.push(
        createEmptyBlock('todo', todoMatch[2], {
          checked: todoMatch[1].toLowerCase() === 'x',
        })
      );
      i += 1;
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      blocks.push(createEmptyBlock('bullet', trimmed.replace(/^[-*+]\s+/, '')));
      i += 1;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      blocks.push(createEmptyBlock('numbered', trimmed.replace(/^\d+\.\s+/, '')));
      i += 1;
      continue;
    }

    const calloutHeader = /^>\s*\[![A-Za-z]+\]\s*(.*)$/.exec(trimmed);
    if (calloutHeader) {
      const emoji = calloutHeader[1].trim() || '💡';
      const calloutLines: string[] = [];
      i += 1;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        calloutLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(createEmptyBlock('callout', calloutLines.join('\n'), { calloutEmoji: emoji }));
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [trimmed.replace(/^>\s?/, '')];
      i += 1;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(createEmptyBlock('quote', quoteLines.join('\n')));
      continue;
    }

    blocks.push(createEmptyBlock('paragraph', line));
    i += 1;
  }

  if (blocks.length === 0) {
    blocks.push(createEmptyBlock('paragraph', ''));
  }

  return { title, icon, tags, blocks };
}

export function computeBacklinks(pages: NotePage[], targetPage: NotePage): BacklinkRef[] {
  const targetNorm = normalizeTitle(targetPage.title);
  if (!targetNorm) return [];

  const refs: BacklinkRef[] = [];
  for (const page of pages) {
    if (page.id === targetPage.id) continue;
    for (const block of page.blocks) {
      const links = extractWikilinks(block.content);
      if (links.some((link) => normalizeTitle(link) === targetNorm)) {
        refs.push({
          sourcePageId: page.id,
          sourceTitle: page.title,
          sourceIcon: page.icon,
          snippet: block.content.trim().slice(0, 140),
          blockId: block.id,
        });
      }
    }
  }
  return refs;
}

export function buildGraphData(pages: NotePage[]): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const titleToId = new Map<string, string>();
  for (const page of pages) {
    titleToId.set(normalizeTitle(page.title), page.id);
  }

  const edgeSet = new Set<string>();
  const edges: GraphEdge[] = [];
  const degreeMap = new Map<string, number>();

  for (const page of pages) {
    degreeMap.set(page.id, 0);
  }

  for (const page of pages) {
    const targets = getPageWikilinks(page);
    for (const targetTitle of targets) {
      const targetId = titleToId.get(normalizeTitle(targetTitle));
      if (!targetId || targetId === page.id) continue;

      const pair = [page.id, targetId].sort().join('::');
      if (!edgeSet.has(pair)) {
        edgeSet.add(pair);
        edges.push({ source: page.id, target: targetId });
        degreeMap.set(page.id, (degreeMap.get(page.id) ?? 0) + 1);
        degreeMap.set(targetId, (degreeMap.get(targetId) ?? 0) + 1);
      }
    }
  }

  const nodes: GraphNode[] = pages.map((page) => ({
    id: page.id,
    title: page.title,
    icon: page.icon,
    degree: degreeMap.get(page.id) ?? 0,
    tags: getPageAllTags(page),
    isDaily: page.isDaily,
  }));

  return { nodes, edges };
}

export function sanitizeSlug(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\-_ ]+/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase() || 'nota'
  );
}
