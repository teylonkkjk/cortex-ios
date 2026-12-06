import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatDateKey,
  generateId,
  markdownToBlocks,
  normalizeTitle,
} from './markdownEngine';
import { createStarterVault } from './starterVault';
import { hashPin, loadVault, parseVaultJson, saveVault } from './storage';
import type {
  Block,
  CortexSettings,
  DatabaseCollection,
  DatabaseRecord,
  MainTab,
  NotePage,
  PageTemplate,
  VaultState,
} from './types';

export function useCortexStore() {
  const [vault, setVault] = useState<VaultState>(() => createStarterVault());
  const [hydrated, setHydrated] = useState(false);
  const [locked, setLocked] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    loadVault().then((loaded) => {
      if (!active) return;
      setVault(loaded);
      setLocked(Boolean(loaded.settings.pinEnabled && loaded.settings.pinHash));
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(saveTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      saveTimerRef.current = window.setTimeout(() => {
        void saveVault(vault);
      }, 250);
    } else {
      void saveVault(vault);
    }
  }, [vault, hydrated]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', vault.settings.theme);
    document.documentElement.style.setProperty('--cortex-accent', vault.settings.accentColor);
    document.documentElement.setAttribute('data-font', vault.settings.fontFamily);
  }, [vault.settings.theme, vault.settings.accentColor, vault.settings.fontFamily]);

  const activePage = useMemo(() => {
    return vault.pages.find((p) => p.id === vault.activePageId) ?? vault.pages[0];
  }, [vault.pages, vault.activePageId]);

  const setActiveTab = useCallback((tab: MainTab) => {
    setVault((prev) => ({ ...prev, activeTab: tab }));
  }, []);

  const selectPage = useCallback((pageId: string) => {
    setVault((prev) => ({
      ...prev,
      activePageId: pageId,
      activeTab: 'notes',
    }));
  }, []);

  const createPage = useCallback(
    (options?: {
      title?: string;
      icon?: string;
      cover?: string;
      parentId?: string | null;
      template?: PageTemplate;
      tags?: string[];
      blocks?: Block[];
    }): NotePage => {
      const now = Date.now();
      const tpl = options?.template;
      const newPage: NotePage = {
        id: generateId('page'),
        title: options?.title?.trim() || (tpl ? tpl.name : 'Nova Nota'),
        icon: options?.icon || tpl?.icon || '📄',
        cover: options?.cover ?? tpl?.cover ?? 'none',
        parentId: options?.parentId ?? null,
        isFavorite: false,
        tags: options?.tags ?? (tpl ? [...tpl.tags] : []),
        createdAt: now,
        updatedAt: now,
        blocks:
          options?.blocks ??
          (tpl
            ? tpl.blocks.map((b) => ({ ...b, id: generateId('blk') }))
            : [{ id: generateId('blk'), type: 'paragraph', content: '' }]),
      };

      setVault((prev) => ({
        ...prev,
        pages: [newPage, ...prev.pages],
        activePageId: newPage.id,
        activeTab: 'notes',
      }));
      return newPage;
    },
    []
  );

  const openOrCreateByTitle = useCallback((rawTitle: string) => {
    const clean = rawTitle.trim();
    if (!clean) return;
    setVault((prev) => {
      const existing = prev.pages.find(
        (p) => normalizeTitle(p.title) === normalizeTitle(clean)
      );
      if (existing) {
        return {
          ...prev,
          activePageId: existing.id,
          activeTab: 'notes',
        };
      }
      const now = Date.now();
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
        blocks: [
          {
            id: generateId('blk'),
            type: 'paragraph',
            content: '',
          },
        ],
      };
      return {
        ...prev,
        pages: [created, ...prev.pages],
        activePageId: created.id,
        activeTab: 'notes',
      };
    });
  }, []);

  const openOrCreateDailyNote = useCallback((dateKey: string = formatDateKey()) => {
    setVault((prev) => {
      const existing = prev.pages.find((p) => p.isDaily && p.dailyDate === dateKey);
      if (existing) {
        return {
          ...prev,
          activePageId: existing.id,
          activeTab: 'notes',
        };
      }
      const now = Date.now();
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
          {
            id: generateId('blk'),
            type: 'callout',
            calloutEmoji: '☀️',
            content: `Nota diária de ${dateKey}. Use [[Wikilinks]] para conectar projetos e ideias.`,
          },
          { id: generateId('blk'), type: 'h2', content: 'Foco & Tarefas' },
          { id: generateId('blk'), type: 'todo', checked: false, content: '' },
          { id: generateId('blk'), type: 'h2', content: 'Notas' },
          { id: generateId('blk'), type: 'paragraph', content: '' },
        ],
      };
      return {
        ...prev,
        pages: [created, ...prev.pages],
        activePageId: created.id,
        activeTab: 'notes',
      };
    });
  }, []);

  const updatePage = useCallback((pageId: string, patch: Partial<NotePage>) => {
    setVault((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, ...patch, updatedAt: Date.now() } : p
      ),
    }));
  }, []);

  const deletePage = useCallback((pageId: string) => {
    setVault((prev) => {
      if (prev.pages.length <= 1) return prev;
      const filtered = prev.pages
        .filter((p) => p.id !== pageId)
        .map((p) => (p.parentId === pageId ? { ...p, parentId: null } : p));
      const nextActive =
        prev.activePageId === pageId ? filtered[0].id : prev.activePageId;
      return {
        ...prev,
        pages: filtered,
        activePageId: nextActive,
      };
    });
  }, []);

  const importMarkdownFiles = useCallback(
    async (files: { name: string; content: string }[]) => {
      const now = Date.now();
      const imported: NotePage[] = files.map((file, idx) => {
        const parsed = markdownToBlocks(file.content);
        const fallbackTitle = file.name.replace(/\.md$/i, '');
        return {
          id: generateId(`imp${idx}`),
          title: parsed.title || fallbackTitle || 'Nota Importada',
          icon: parsed.icon || '📥',
          cover: 'none',
          parentId: null,
          isFavorite: false,
          tags: parsed.tags ?? [],
          blocks: parsed.blocks,
          createdAt: now,
          updatedAt: now,
        };
      });

      if (imported.length === 0) return 0;

      setVault((prev) => ({
        ...prev,
        pages: [...imported, ...prev.pages],
        activePageId: imported[0].id,
        activeTab: 'notes',
      }));
      return imported.length;
    },
    []
  );

  const selectCollection = useCallback((collectionId: string) => {
    setVault((prev) => ({ ...prev, activeCollectionId: collectionId }));
  }, []);

  const createCollection = useCallback((title: string, icon = '🗃️') => {
    const clean = title.trim() || 'Nova Base';
    const col: DatabaseCollection = {
      id: generateId('col'),
      title: clean,
      icon,
      description: 'Base de dados local do Cortex.',
    };
    setVault((prev) => ({
      ...prev,
      collections: [...prev.collections, col],
      activeCollectionId: col.id,
    }));
  }, []);

  const addRecord = useCallback(
    (
      collectionId: string,
      input: Omit<DatabaseRecord, 'id' | 'collectionId' | 'createdAt' | 'updatedAt'>
    ) => {
      const now = Date.now();
      const rec: DatabaseRecord = {
        ...input,
        id: generateId('rec'),
        collectionId,
        createdAt: now,
        updatedAt: now,
      };
      setVault((prev) => ({
        ...prev,
        records: [rec, ...prev.records],
      }));
    },
    []
  );

  const updateRecord = useCallback((recordId: string, patch: Partial<DatabaseRecord>) => {
    setVault((prev) => ({
      ...prev,
      records: prev.records.map((r) =>
        r.id === recordId ? { ...r, ...patch, updatedAt: Date.now() } : r
      ),
    }));
  }, []);

  const deleteRecord = useCallback((recordId: string) => {
    setVault((prev) => ({
      ...prev,
      records: prev.records.filter((r) => r.id !== recordId),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<CortexSettings>) => {
    setVault((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const setPinCode = useCallback((pin: string | null) => {
    if (!pin) {
      setVault((prev) => ({
        ...prev,
        settings: { ...prev.settings, pinEnabled: false, pinHash: '' },
      }));
      setLocked(false);
      return;
    }
    const clean = pin.trim();
    if (!clean) return;
    setVault((prev) => ({
      ...prev,
      settings: { ...prev.settings, pinEnabled: true, pinHash: hashPin(clean) },
    }));
  }, []);

  const tryUnlock = useCallback(
    (pin: string): boolean => {
      if (!vault.settings.pinEnabled || !vault.settings.pinHash) {
        setLocked(false);
        return true;
      }
      const ok = hashPin(pin.trim()) === vault.settings.pinHash;
      if (ok) setLocked(false);
      return ok;
    },
    [vault.settings.pinEnabled, vault.settings.pinHash]
  );

  const restoreVaultFromJson = useCallback((raw: string) => {
    const restored = parseVaultJson(raw);
    setVault(restored);
    setLocked(Boolean(restored.settings.pinEnabled && restored.settings.pinHash));
  }, []);

  const resetStarterVault = useCallback(() => {
    const fresh = createStarterVault();
    setVault(fresh);
    setLocked(false);
  }, []);

  return {
    vault,
    hydrated,
    locked,
    activePage,
    setActiveTab,
    selectPage,
    createPage,
    openOrCreateByTitle,
    openOrCreateDailyNote,
    updatePage,
    deletePage,
    importMarkdownFiles,
    selectCollection,
    createCollection,
    addRecord,
    updateRecord,
    deleteRecord,
    updateSettings,
    setPinCode,
    tryUnlock,
    lockNow: () => {
      if (vault.settings.pinEnabled) setLocked(true);
    },
    restoreVaultFromJson,
    resetStarterVault,
  };
}
