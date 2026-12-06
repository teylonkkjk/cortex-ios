export type ThemeId = 'obsidian' | 'notion-light' | 'oled';

export type MainTab = 'notes' | 'database' | 'graph' | 'daily' | 'settings';

export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'todo'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'callout'
  | 'code'
  | 'divider';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  calloutEmoji?: string;
  language?: string;
}

export interface NotePage {
  id: string;
  title: string;
  icon: string;
  cover: string;
  parentId: string | null;
  isFavorite: boolean;
  isDaily?: boolean;
  dailyDate?: string;
  tags: string[];
  blocks: Block[];
  createdAt: number;
  updatedAt: number;
}

export type DatabaseStatus = string;

export type DatabasePriority = 'Alta' | 'Média' | 'Baixa';

export type DatabaseViewMode = 'list' | 'kanban' | 'table';

export type DatabaseMode = 'tasks' | 'project';

export interface StatusPreset {
  id: string;
  label: string;
  mode: DatabaseMode;
  statuses: string[];
}

export interface DatabaseCollection {
  id: string;
  title: string;
  icon: string;
  description: string;
  mode: DatabaseMode;
  statuses: string[];
}

export interface DatabaseRecord {
  id: string;
  collectionId: string;
  title: string;
  status: DatabaseStatus;
  priority: DatabasePriority;
  dueDate: string;
  tags: string[];
  linkedPageId?: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface CortexSettings {
  theme: ThemeId;
  accentColor: string;
  fontFamily: 'sans' | 'serif' | 'mono';
  pinEnabled: boolean;
  pinHash: string;
  focusMode: boolean;
}

export interface VaultState {
  version: number;
  pages: NotePage[];
  collections: DatabaseCollection[];
  records: DatabaseRecord[];
  settings: CortexSettings;
  activeTab: MainTab;
  activePageId: string;
  activeCollectionId: string;
}

export interface BacklinkRef {
  sourcePageId: string;
  sourceTitle: string;
  sourceIcon: string;
  snippet: string;
  blockId: string;
}

export interface GraphNode {
  id: string;
  title: string;
  icon: string;
  degree: number;
  tags: string[];
  isDaily?: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface PageTemplate {
  id: string;
  name: string;
  icon: string;
  description: string;
  cover: string;
  tags: string[];
  blocks: Omit<Block, 'id'>[];
}

export interface PageTreeNode {
  page: NotePage;
  depth: number;
  children: PageTreeNode[];
}
