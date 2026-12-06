import { pageToMarkdown, sanitizeSlug } from '../domain/markdown';
import type { DatabaseRecord, NotePage, VaultState } from '../domain/types';
import { createMarkdownVaultZip } from '../domain/zipVault';
import { exportVaultJson } from './persistence';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPageMarkdown(page: NotePage): void {
  const md = pageToMarkdown(page);
  downloadBlob(
    new Blob([md], { type: 'text/markdown;charset=utf-8' }),
    `${sanitizeSlug(page.title)}.md`
  );
}

export function exportVaultZip(pages: NotePage[]): void {
  const zipBytes = createMarkdownVaultZip(pages);
  const buffer = new ArrayBuffer(zipBytes.byteLength);
  new Uint8Array(buffer).set(zipBytes);
  downloadBlob(
    new Blob([buffer], { type: 'application/zip' }),
    'cortex-vault-markdown.zip'
  );
}

export function exportVaultBackupJson(vault: VaultState): void {
  const json = exportVaultJson(vault);
  downloadBlob(
    new Blob([json], { type: 'application/json' }),
    'cortex-backup.json'
  );
}

export function exportRecordsCsv(
  collectionTitle: string,
  records: DatabaseRecord[]
): void {
  const header = ['Titulo', 'Status', 'Prioridade', 'Prazo', 'Tags'];
  const rows = records.map((r) => [
    `"${r.title.replace(/"/g, '""')}"`,
    r.status,
    r.priority,
    r.dueDate,
    `"${r.tags.join(', ')}"`,
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  downloadBlob(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    `${sanitizeSlug(collectionTitle || 'database')}.csv`
  );
}
