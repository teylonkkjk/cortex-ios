import { getPageAllTags } from './markdown';
import type { NotePage, PageTreeNode } from './types';

const MAX_TREE_DEPTH = 4;

export function buildPageTree(pages: NotePage[]): PageTreeNode[] {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const childrenMap = new Map<string | null, NotePage[]>();

  for (const page of pages) {
    const validParent =
      page.parentId && page.parentId !== page.id && byId.has(page.parentId)
        ? page.parentId
        : null;
    const bucket = childrenMap.get(validParent) ?? [];
    bucket.push(page);
    childrenMap.set(validParent, bucket);
  }

  const visited = new Set<string>();

  const buildBranch = (parentId: string | null, depth: number): PageTreeNode[] => {
    const list = childrenMap.get(parentId) ?? [];
    const nodes: PageTreeNode[] = [];
    for (const page of list) {
      if (visited.has(page.id)) continue;
      visited.add(page.id);
      const nextDepth = Math.min(depth + 1, MAX_TREE_DEPTH);
      nodes.push({
        page,
        depth,
        children: depth < MAX_TREE_DEPTH ? buildBranch(page.id, nextDepth) : [],
      });
    }
    return nodes;
  };

  const roots = buildBranch(null, 0);

  // Guard against disconnected cycles so no page is ever hidden
  for (const page of pages) {
    if (!visited.has(page.id)) {
      visited.add(page.id);
      roots.push({ page, depth: 0, children: [] });
    }
  }

  return roots;
}

export function collectTagCounts(pages: NotePage[], limit = 16): [string, number][] {
  const counts = new Map<string, number>();
  for (const page of pages) {
    for (const tag of getPageAllTags(page)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

export function filterPages(
  pages: NotePage[],
  query: string,
  tag: string | null
): NotePage[] {
  const q = query.trim().toLowerCase();
  return pages.filter((page) => {
    const tags = getPageAllTags(page);
    if (tag && !tags.includes(tag)) return false;
    if (!q) return true;
    if (page.title.toLowerCase().includes(q)) return true;
    if (tags.some((t) => t.includes(q))) return true;
    return page.blocks.some((block) => block.content.toLowerCase().includes(q));
  });
}
