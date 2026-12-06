import { useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FileArchive,
  Lock,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { exportVaultJson } from '../core/storage';
import type { CortexSettings, ThemeId, VaultState } from '../core/types';
import { createMarkdownVaultZip } from '../core/zipVault';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  vault: VaultState;
  onUpdateSettings: (patch: Partial<CortexSettings>) => void;
  onSetPin: (pin: string | null) => void;
  onImportMarkdown: (files: { name: string; content: string }[]) => Promise<number>;
  onRestoreJson: (raw: string) => void;
  onResetVault: () => void;
}

const ACCENT_PALETTE = ['#8b5cf6', '#3b82f6', '#10b981', '#f97316', '#ec4899'];

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsModal({
  open,
  onClose,
  vault,
  onUpdateSettings,
  onSetPin,
  onImportMarkdown,
  onRestoreJson,
  onResetVault,
}: SettingsModalProps) {
  const [pinDraft, setPinDraft] = useState('');
  const [feedback, setFeedback] = useState('');
  const mdInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleExportZip = () => {
    const zipBytes = createMarkdownVaultZip(vault.pages);
    const buffer = new ArrayBuffer(zipBytes.byteLength);
    new Uint8Array(buffer).set(zipBytes);
    triggerDownload(
      new Blob([buffer], { type: 'application/zip' }),
      'cortex-vault-markdown.zip'
    );
    setFeedback(`Exportado .zip com ${vault.pages.length} notas Markdown.`);
  };

  const handleExportJson = () => {
    const json = exportVaultJson(vault);
    triggerDownload(
      new Blob([json], { type: 'application/json' }),
      'cortex-backup.json'
    );
    setFeedback('Backup JSON completo salvo.');
  };

  const handleMdImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const loaded: { name: string; content: string }[] = [];
    for (const file of Array.from(fileList)) {
      loaded.push({ name: file.name, content: await file.text() });
    }
    const count = await onImportMarkdown(loaded);
    setFeedback(`${count} arquivo(s) Markdown importado(s).`);
    e.target.value = '';
  };

  const handleJsonImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onRestoreJson(text);
      setFeedback('Vault restaurado a partir do backup JSON.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao ler JSON.');
    }
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: 18 }}>Ajustes do Cortex</h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
              TEMA VISUAL
            </div>
            <div className="segmented" style={{ width: '100%' }}>
              {(
                [
                  { id: 'obsidian', label: 'Obsidian Dark' },
                  { id: 'notion-light', label: 'Notion Light' },
                  { id: 'oled', label: 'OLED Black' },
                ] as { id: ThemeId; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  className={vault.settings.theme === t.id ? 'active' : ''}
                  style={{ flex: 1 }}
                  onClick={() => onUpdateSettings({ theme: t.id })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
              COR DE DESTAQUE & TIPOGRAFIA
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {ACCENT_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdateSettings({ accentColor: hex })}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: hex,
                      border:
                        vault.settings.accentColor === hex
                          ? '3px solid var(--text-primary)'
                          : '2px solid transparent',
                    }}
                  />
                ))}
              </div>
              <div className="segmented">
                {(['sans', 'serif', 'mono'] as const).map((font) => (
                  <button
                    key={font}
                    className={vault.settings.fontFamily === font ? 'active' : ''}
                    onClick={() => onUpdateSettings({ fontFamily: font })}
                  >
                    {font.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
              PORTABILIDADE OBSIDIAN (.MD / .ZIP / JSON)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="btn-primary" onClick={handleExportZip}>
                <FileArchive size={15} /> Exportar Vault .zip
              </button>
              <button className="btn-secondary" onClick={handleExportJson}>
                <Download size={15} /> Backup JSON
              </button>
              <button
                className="btn-secondary"
                onClick={() => mdInputRef.current?.click()}
              >
                <Upload size={15} /> Importar .md
              </button>
              <button
                className="btn-secondary"
                onClick={() => jsonInputRef.current?.click()}
              >
                <Upload size={15} /> Restaurar JSON
              </button>
            </div>
            <input
              ref={mdInputRef}
              type="file"
              accept=".md,.markdown,text/markdown,text/plain"
              multiple
              hidden
              onChange={handleMdImport}
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={handleJsonImport}
            />
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
              PRIVACIDADE LOCAL (PIN DO VAULT)
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="password"
                inputMode="numeric"
                className="field-input"
                placeholder={vault.settings.pinEnabled ? 'Novo PIN...' : 'Definir PIN (ex: 1234)'}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
              />
              <button
                className="btn-primary"
                onClick={() => {
                  if (pinDraft.trim().length >= 3) {
                    onSetPin(pinDraft);
                    setPinDraft('');
                    setFeedback('PIN de bloqueio ativado.');
                  }
                }}
              >
                <Lock size={14} /> Ativar
              </button>
              {vault.settings.pinEnabled && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    onSetPin(null);
                    setFeedback('PIN removido.');
                  }}
                >
                  Desativar
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
            <button
              className="btn-secondary"
              onClick={() => {
                onResetVault();
                setFeedback('Vault restaurado para notas iniciais.');
              }}
            >
              <RotateCcw size={14} /> Resetar Vault Padrão
            </button>
            {feedback && (
              <span style={{ fontSize: 12, color: 'var(--cortex-accent)' }}>{feedback}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
