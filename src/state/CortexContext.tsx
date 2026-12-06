import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import { generateId, markdownToBlocks } from '../domain/markdown';
import type { NotePage, VaultState } from '../domain/types';
import {
  createInitialHistoryState,
  historyReducer,
  type HistoryAction,
} from '../domain/vaultReducer';
import {
  hashPin,
  loadVault,
  parseVaultJson,
  saveVault,
} from '../services/persistence';

export interface ToastMessage {
  id: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface CortexContextValue {
  vault: VaultState;
  activePage: NotePage | undefined;
  hydrated: boolean;
  locked: boolean;
  canUndo: boolean;
  canRedo: boolean;
  dispatch: Dispatch<HistoryAction>;
  undo: () => void;
  redo: () => void;
  toast: ToastMessage | null;
  showToast: (text: string, action?: { label: string; onClick: () => void }) => void;
  dismissToast: () => void;
  setPinCode: (pin: string | null) => void;
  tryUnlock: (pin: string) => boolean;
  lockNow: () => void;
  importMarkdownFiles: (files: { name: string; content: string }[]) => Promise<number>;
  restoreVaultFromJson: (raw: string) => void;
}

const CortexContext = createContext<CortexContextValue | null>(null);

export function CortexProvider({ children }: { children: ReactNode }) {
  const [history, dispatch] = useReducer(
    historyReducer,
    undefined,
    () => createInitialHistoryState()
  );
  const vault = history.present;

  const [hydrated, setHydrated] = useState(false);
  const [locked, setLocked] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    loadVault().then((loaded) => {
      if (!active) return;
      dispatch({ type: 'HYDRATE', state: loaded });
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

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const showToast = useCallback(
    (text: string, action?: { label: string; onClick: () => void }) => {
      if (toastTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: generateId('toast'),
        text,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      if (typeof window !== 'undefined') {
        toastTimerRef.current = window.setTimeout(() => {
          setToast(null);
        }, 4200);
      }
    },
    []
  );

  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);

  const setPinCode = useCallback((pin: string | null) => {
    if (!pin) {
      dispatch({ type: 'SET_PIN_HASH', pinEnabled: false, pinHash: '' });
      setLocked(false);
      return;
    }
    const clean = pin.trim();
    if (!clean) return;
    dispatch({ type: 'SET_PIN_HASH', pinEnabled: true, pinHash: hashPin(clean) });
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

  const lockNow = useCallback(() => {
    if (vault.settings.pinEnabled) {
      setLocked(true);
    }
  }, [vault.settings.pinEnabled]);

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
      dispatch({ type: 'IMPORT_PAGES', pages: imported });
      return imported.length;
    },
    []
  );

  const restoreVaultFromJson = useCallback((raw: string) => {
    const restored = parseVaultJson(raw);
    dispatch({ type: 'HYDRATE', state: restored });
    setLocked(Boolean(restored.settings.pinEnabled && restored.settings.pinHash));
  }, []);

  const value: CortexContextValue = {
    vault,
    activePage,
    hydrated,
    locked,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    dispatch,
    undo,
    redo,
    toast,
    showToast,
    dismissToast,
    setPinCode,
    tryUnlock,
    lockNow,
    importMarkdownFiles,
    restoreVaultFromJson,
  };

  return <CortexContext.Provider value={value}>{children}</CortexContext.Provider>;
}

export function useCortex(): CortexContextValue {
  const ctx = useContext(CortexContext);
  if (!ctx) {
    throw new Error('useCortex precisa ser usado dentro de <CortexProvider>');
  }
  return ctx;
}
