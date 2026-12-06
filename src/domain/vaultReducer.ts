import {
  createEmptyBlock,
  formatDateKey,
  generateId,
  normalizeTitle,
} from './markdown';
import {
  createStarterVault,
  DEFAULT_TASK_STATUSES,
} from './starterVault';
import type {
  Block,
  BlockType,
  CortexSettings,
  DatabaseCollection,
  DatabaseMode,
  DatabaseRecord,
  MainTab,
  NotePage,
  PageTemplate,
  VaultState,
} from './types';

export type VaultAction =
  | { type: 'HYDRATE'; state: VaultState }
  | { type: 'SET_TAB'; tab: MainTab }
  | { type: 'SELECT_PAGE'; pageId: string }
  | {
      type: 'CREATE_PAGE';
      options?: {
        id?: string;
        title?: string;
        icon?: string;
        cover?: string;
        parentId?: string | null;
        template?: PageTemplate;
        tags?: string[];
        blocks?: Block[];
      };
    }
  | { type: 'UPDATE_PAGE'; pageId: string; patch: Partial<NotePage> }
  | { type: 'DELETE_PAGE'; pageId: string }
  | { type: 'DUPLICATE_PAGE'; pageId: string }
  | { type: 'OPEN_OR_CREATE_WIKILINK'; title: string }
  | { type: 'OPEN_OR_CREATE_DAILY'; dateKey?: string }
  | {
      type: 'UPDATE_BLOCK';
      pageId: string;
      blockId: string;
      patch: Partial<Block>;
    }
  | {
      type: 'INSERT_BLOCK_AFTER';
      pageId: string;
      afterBlockId: string;
      blockType?: BlockType;
      newBlockId?: string;
    }
  | {
      type: 'MOVE_BLOCK';
      pageId: string;
      blockId: string;
      direction: -1 | 1;
    }
  | { type: 'REMOVE_BLOCK'; pageId: string; blockId: string }
  | { type: 'REPLACE_PAGE_BLOCKS'; pageId: string; blocks: Block[] }
  | { type: 'IMPORT_PAGES'; pages: NotePage[] }
  | { type: 'SELECT_COLLECTION'; collectionId: string }
  | {
      type: 'CREATE_COLLECTION';
      title: string;
      icon?: string;
      mode?: DatabaseMode;
      statuses?: string[];
    }
  | {
      type: 'UPDATE_COLLECTION';
      collectionId: string;
      patch: Partial<DatabaseCollection>;
      statusRenames?: Record<string, string>;
    }
  | { type: 'DELETE_COLLECTION'; collectionId: string }
  | {
      type: 'ADD_RECORD';
      collectionId: string;
      input: Omit<DatabaseRecord, 'id' | 'collectionId' | 'createdAt' | 'updatedAt'>;
    }
  | { type: 'UPDATE_RECORD'; recordId: string; patch: Partial<DatabaseRecord> }
  | { type: 'TOGGLE_RECORD_DONE'; recordId: string }
  | { type: 'DELETE_RECORD'; recordId: string }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<CortexSettings> }
  | { type: 'SET_PIN_HASH'; pinEnabled: boolean; pinHash: string }
  | { type: 'RESET_VAULT' };

const NON_UNDOABLE_ACTIONS = new Set<VaultAction['type']>([
  'HYDRATE',
  'SET_TAB',
  'SELECT_PAGE',
  'SELECT_COLLECTION',
]);

function sanitizeStatuses(list: string[] | undefined): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of list ?? []) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(clean);
  }
  if (unique.length >= 2) return unique;
  if (unique.length === 1) {
    return [unique[0], unique[0] === 'Feito' ? 'A fazer' : 'Feito'];
  }
  return [...DEFAULT_TASK_STATUSES];
}

export function vaultReducer(state: VaultState, action: VaultAction): VaultState {
  const now = Date.now();

  switch (action.type) {
    case 'HYDRATE':
      return action.state;

    case 'SET_TAB':
      return { ...state, activeTab: action.tab };

    case 'SELECT_PAGE': {
      const exists = state.pages.some((p) => p.id === action.pageId);
      if (!exists) return state;
      return {
        ...state,
        activePageId: action.pageId,
        activeTab: 'notes',
      };
    }

    case 'CREATE_PAGE': {
      const tpl = action.options?.template;
      const newPage: NotePage = {
        id: action.options?.id || generateId('page'),
        title: action.options?.title?.trim() || (tpl ? tpl.name : 'Nova Nota'),
        icon: action.options?.icon || tpl?.icon || '📄',
        cover: action.options?.cover ?? tpl?.cover ?? 'none',
        parentId: action.options?.parentId ?? null,
        isFavorite: false,
        tags: optionsOrTplTags(action.options?.tags, tpl?.tags),
        createdAt: now,
        updatedAt: now,
        blocks:
          action.options?.blocks ??
          (tpl
            ? tpl.blocks.map((b) => ({ ...b, id: generateId('blk') }))
            : [createEmptyBlock('paragraph', '')]),
      };
      return {
        ...state,
        pages: [newPage, ...state.pages],
        activePageId: newPage.id,
        activeTab: 'notes',
      };
    }

    case 'UPDATE_PAGE':
      return {
        ...state,
        pages: state.pages.map((p) =>
          p.id === action.pageId ? { ...p, ...action.patch, updatedAt: now } : p
        ),
      };

    case 'DELETE_PAGE': {
      if (state.pages.length <= 1) return state;
      const target = state.pages.find((p) => p.id === action.pageId);
      if (!target) return state;
      const reParentTarget = target.parentId ?? null;
      const filtered = state.pages
        .filter((p) => p.id !== action.pageId)
        .map((p) =>
          p.parentId === action.pageId ? { ...p, parentId: reParentTarget } : p
        );
      const nextActive =
        state.activePageId === action.pageId ? filtered[0].id : state.activePageId;
      return {
        ...state,
        pages: filtered,
        activePageId: nextActive,
        records: state.records.map((r) =>
          r.linkedPageId === action.pageId ? { ...r, linkedPageId: undefined } : r
        ),
      };
    }

    case 'DUPLICATE_PAGE': {
      const source = state.pages.find((p) => p.id === action.pageId);
      if (!source) return state;
      const copy: NotePage = {
        ...source,
        id: generateId('page'),
        title: `${source.title} (cópia)`,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
        blocks: source.blocks.map((b) => ({ ...b, id: generateId('blk') })),
      };
      return {
        ...state,
        pages: [copy, ...state.pages],
        activePageId: copy.id,
        activeTab: 'notes',
      };
    }

    case 'OPEN_OR_CREATE_WIKILINK': {
      const clean = action.title.trim();
      if (!clean) return state;
      const existing = state.pages.find(
        (p) => normalizeTitle(p.title) === normalizeTitle(clean)
      );
      if (existing) {
        return { ...state, activePageId: existing.id, activeTab: 'notes' };
      }
      const created: NotePage = {
        id: generateId('page'),
        title: clean,
        icon: '📝',
        cover: 'none',
        parentId: null,
        isFavorite: false,
        tags: [],
        createdAt: now,
        updatedAt: now,
        blocks: [createEmptyBlock('paragraph', '')],
      };
      return {
        ...state,
        pages: [created, ...state.pages],
        activePageId: created.id,
        activeTab: 'notes',
      };
    }

    case 'OPEN_OR_CREATE_DAILY': {
      const dateKey = action.dateKey ?? formatDateKey();
      const existing = state.pages.find(
        (p) => p.isDaily && p.dailyDate === dateKey
      );
      if (existing) {
        return { ...state, activePageId: existing.id, activeTab: 'notes' };
      }
      const created: NotePage = {
        id: `page-daily-${dateKey}-${Math.random().toString(36).slice(2, 5)}`,
        title: `Diário ${dateKey}`,
        icon: '📅',
        cover: 'none',
        parentId: null,
        isFavorite: false,
        isDaily: true,
        dailyDate: dateKey,
        tags: ['daily'],
        createdAt: now,
        updatedAt: now,
        blocks: [
          createEmptyBlock(
            'callout',
            `Nota diária de ${dateKey}. Use [[Wikilinks]] para conectar projetos e ideias.`,
            { calloutEmoji: '☀️' }
          ),
          createEmptyBlock('h2', 'Foco & Tarefas'),
          createEmptyBlock('todo', ''),
          createEmptyBlock('h2', 'Notas'),
          createEmptyBlock('paragraph', ''),
        ],
      };
      return {
        ...state,
        pages: [created, ...state.pages],
        activePageId: created.id,
        activeTab: 'notes',
      };
    }

    case 'UPDATE_BLOCK':
      return {
        ...state,
        pages: state.pages.map((p) => {
          if (p.id !== action.pageId) return p;
          return {
            ...p,
            updatedAt: now,
            blocks: p.blocks.map((b) =>
              b.id === action.blockId ? { ...b, ...action.patch } : b
            ),
          };
        }),
      };

    case 'INSERT_BLOCK_AFTER': {
      const blockType = action.blockType ?? 'paragraph';
      const created: Block = {
        ...createEmptyBlock(blockType, ''),
        id: action.newBlockId || generateId('blk'),
      };
      return {
        ...state,
        pages: state.pages.map((p) => {
          if (p.id !== action.pageId) return p;
          const idx = p.blocks.findIndex((b) => b.id === action.afterBlockId);
          const next = [...p.blocks];
          const insertAt = idx === -1 ? next.length : idx + 1;
          next.splice(insertAt, 0, created);
          return { ...p, updatedAt: now, blocks: next };
        }),
      };
    }

    case 'MOVE_BLOCK':
      return {
        ...state,
        pages: state.pages.map((p) => {
          if (p.id !== action.pageId) return p;
          const idx = p.blocks.findIndex((b) => b.id === action.blockId);
          const target = idx + action.direction;
          if (idx < 0 || target < 0 || target >= p.blocks.length) return p;
          const next = [...p.blocks];
          const [moved] = next.splice(idx, 1);
          next.splice(target, 0, moved);
          return { ...p, updatedAt: now, blocks: next };
        }),
      };

    case 'REMOVE_BLOCK':
      return {
        ...state,
        pages: state.pages.map((p) => {
          if (p.id !== action.pageId) return p;
          if (p.blocks.length <= 1) {
            return {
              ...p,
              updatedAt: now,
              blocks: [createEmptyBlock('paragraph', '')],
            };
          }
          return {
            ...p,
            updatedAt: now,
            blocks: p.blocks.filter((b) => b.id !== action.blockId),
          };
        }),
      };

    case 'REPLACE_PAGE_BLOCKS':
      return {
        ...state,
        pages: state.pages.map((p) =>
          p.id === action.pageId ? { ...p, updatedAt: now, blocks: action.blocks } : p
        ),
      };

    case 'IMPORT_PAGES': {
      if (action.pages.length === 0) return state;
      return {
        ...state,
        pages: [...action.pages, ...state.pages],
        activePageId: action.pages[0].id,
        activeTab: 'notes',
      };
    }

    case 'SELECT_COLLECTION':
      return { ...state, activeCollectionId: action.collectionId };

    case 'CREATE_COLLECTION': {
      const clean = action.title.trim() || 'Nova Base';
      const statuses = sanitizeStatuses(action.statuses);
      const mode: DatabaseMode =
        action.mode ?? (statuses.length <= 2 ? 'tasks' : 'project');
      const col: DatabaseCollection = {
        id: generateId('col'),
        title: clean,
        icon: action.icon || (mode === 'tasks' ? '✅' : '🗂️'),
        description:
          mode === 'tasks'
            ? 'Lista prática para tarefas e lembretes rápidos.'
            : 'Base de projetos com etapas personalizáveis.',
        mode,
        statuses,
      };
      return {
        ...state,
        collections: [...state.collections, col],
        activeCollectionId: col.id,
      };
    }

    case 'UPDATE_COLLECTION': {
      const target = state.collections.find((c) => c.id === action.collectionId);
      if (!target) return state;

      const nextStatuses = action.patch.statuses
        ? sanitizeStatuses(action.patch.statuses)
        : target.statuses;
      const validSet = new Set(nextStatuses);
      const renames = action.statusRenames ?? {};

      const updatedCollections = state.collections.map((c) =>
        c.id === action.collectionId
          ? {
              ...c,
              ...action.patch,
              statuses: nextStatuses,
            }
          : c
      );

      const updatedRecords = state.records.map((r) => {
        if (r.collectionId !== action.collectionId) return r;
        const renamed = renames[r.status] ?? r.status;
        if (validSet.has(renamed)) {
          return renamed === r.status ? r : { ...r, status: renamed, updatedAt: now };
        }
        return { ...r, status: nextStatuses[0], updatedAt: now };
      });

      return {
        ...state,
        collections: updatedCollections,
        records: updatedRecords,
      };
    }

    case 'DELETE_COLLECTION': {
      if (state.collections.length <= 1) return state;
      const filteredCols = state.collections.filter(
        (c) => c.id !== action.collectionId
      );
      const nextActive =
        state.activeCollectionId === action.collectionId
          ? filteredCols[0].id
          : state.activeCollectionId;
      return {
        ...state,
        collections: filteredCols,
        activeCollectionId: nextActive,
        records: state.records.filter(
          (r) => r.collectionId !== action.collectionId
        ),
      };
    }

    case 'ADD_RECORD': {
      const rec: DatabaseRecord = {
        ...action.input,
        id: generateId('rec'),
        collectionId: action.collectionId,
        createdAt: now,
        updatedAt: now,
      };
      return { ...state, records: [rec, ...state.records] };
    }

    case 'UPDATE_RECORD':
      return {
        ...state,
        records: state.records.map((r) =>
          r.id === action.recordId ? { ...r, ...action.patch, updatedAt: now } : r
        ),
      };

    case 'TOGGLE_RECORD_DONE': {
      const target = state.records.find((r) => r.id === action.recordId);
      if (!target) return state;
      const col = state.collections.find((c) => c.id === target.collectionId);
      const statuses = col?.statuses?.length ? col.statuses : DEFAULT_TASK_STATUSES;
      const openStatus = statuses[0];
      const doneStatus = statuses[statuses.length - 1];
      const nextStatus = target.status === doneStatus ? openStatus : doneStatus;
      return {
        ...state,
        records: state.records.map((r) =>
          r.id === action.recordId
            ? { ...r, status: nextStatus, updatedAt: now }
            : r
        ),
      };
    }

    case 'DELETE_RECORD':
      return {
        ...state,
        records: state.records.filter((r) => r.id !== action.recordId),
      };

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.patch },
      };

    case 'SET_PIN_HASH':
      return {
        ...state,
        settings: {
          ...state.settings,
          pinEnabled: action.pinEnabled,
          pinHash: action.pinHash,
        },
      };

    case 'RESET_VAULT':
      return createStarterVault();

    default:
      return state;
  }
}

function optionsOrTplTags(optTags?: string[], tplTags?: string[]): string[] {
  if (optTags) return optTags;
  if (tplTags) return [...tplTags];
  return [];
}

export interface HistoryState {
  past: VaultState[];
  present: VaultState;
  future: VaultState[];
}

export type HistoryAction = VaultAction | { type: 'UNDO' } | { type: 'REDO' };

const MAX_HISTORY = 30;

export function createInitialHistoryState(initial?: VaultState): HistoryState {
  return {
    past: [],
    present: initial ?? createStarterVault(),
    future: [],
  };
}

export function historyReducer(
  state: HistoryState,
  action: HistoryAction
): HistoryState {
  if (action.type === 'UNDO') {
    if (state.past.length === 0) return state;
    const previous = state.past[state.past.length - 1];
    return {
      past: state.past.slice(0, -1),
      present: previous,
      future: [state.present, ...state.future].slice(0, MAX_HISTORY),
    };
  }

  if (action.type === 'REDO') {
    if (state.future.length === 0) return state;
    const next = state.future[0];
    return {
      past: [...state.past, state.present].slice(-MAX_HISTORY),
      present: next,
      future: state.future.slice(1),
    };
  }

  if (action.type === 'HYDRATE') {
    return {
      past: [],
      present: action.state,
      future: [],
    };
  }

  const nextPresent = vaultReducer(state.present, action);
  if (nextPresent === state.present) return state;

  if (NON_UNDOABLE_ACTIONS.has(action.type)) {
    return { ...state, present: nextPresent };
  }

  return {
    past: [...state.past, state.present].slice(-MAX_HISTORY),
    present: nextPresent,
    future: [],
  };
}
