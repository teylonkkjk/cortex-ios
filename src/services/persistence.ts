import {
  createStarterVault,
  DEFAULT_PROJECT_STATUSES,
  DEFAULT_TASK_STATUSES,
} from '../domain/starterVault';
import type { DatabaseCollection, VaultState } from '../domain/types';

const DB_NAME = 'cortex_vault_db_v1';
const STORE_NAME = 'vault_store';
const VAULT_KEY = 'primary_vault';
const LS_KEY = 'cortex_vault_fallback_v1';

export function hashPin(pin: string): string {
  let hash = 2166136261;
  for (let i = 0; i < pin.length; i += 1) {
    hash ^= pin.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function normalizeVaultState(raw: Partial<VaultState>): VaultState {
  const starter = createStarterVault();
  const rawCollections = Array.isArray(raw.collections) && raw.collections.length > 0
    ? raw.collections
    : starter.collections;

  const normalizedCollections: DatabaseCollection[] = rawCollections.map((col) => {
    const statuses =
      Array.isArray(col.statuses) && col.statuses.length >= 2
        ? col.statuses
        : col.mode === 'tasks'
          ? [...DEFAULT_TASK_STATUSES]
          : [...DEFAULT_PROJECT_STATUSES];
    const mode = col.mode ?? (statuses.length <= 2 ? 'tasks' : 'project');
    return {
      ...col,
      mode,
      statuses,
    };
  });

  return {
    version: typeof raw.version === 'number' ? raw.version : 3,
    pages: Array.isArray(raw.pages) && raw.pages.length > 0 ? raw.pages : starter.pages,
    collections: normalizedCollections,
    records: Array.isArray(raw.records) ? raw.records : starter.records,
    settings: {
      ...starter.settings,
      ...(raw.settings ?? {}),
    },
    activeTab: raw.activeTab ?? 'notes',
    activePageId: raw.activePageId || raw.pages?.[0]?.id || starter.activePageId,
    activeCollectionId:
      raw.activeCollectionId ||
      normalizedCollections[0]?.id ||
      starter.activeCollectionId,
  };
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadVault(): Promise<VaultState> {
  const db = await openVaultDb();
  if (db) {
    try {
      const loaded = await new Promise<VaultState | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(VAULT_KEY);
        req.onsuccess = () => resolve((req.result as VaultState | undefined) ?? null);
        req.onerror = () => resolve(null);
      });
      if (loaded && Array.isArray(loaded.pages) && loaded.pages.length > 0) {
        return normalizeVaultState(loaded);
      }
    } catch {
      // Fallback to localStorage below
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        return parseVaultJson(raw);
      }
    } catch {
      // Fallback to starter vault
    }
  }

  return createStarterVault();
}

export async function saveVault(state: VaultState): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors on fallback
    }
  }

  const db = await openVaultDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, VAULT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function exportVaultJson(state: VaultState): string {
  return JSON.stringify(state, null, 2);
}

export function parseVaultJson(raw: string): VaultState {
  const parsed = JSON.parse(raw) as Partial<VaultState> | null;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup JSON inválido.');
  }
  if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
    throw new Error('O backup precisa conter ao menos uma página.');
  }
  if (!Array.isArray(parsed.collections) || !Array.isArray(parsed.records)) {
    throw new Error('Estrutura de databases ausente no backup.');
  }
  if (!parsed.settings || typeof parsed.settings.theme !== 'string') {
    throw new Error('Configurações ausentes no backup.');
  }

  return normalizeVaultState(parsed);
}
