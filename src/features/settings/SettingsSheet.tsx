import { useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FileArchive,
  Lock,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { ThemeId } from '../../domain/types';
import { exportVaultBackupJson, exportVaultZip } from '../../services/fileExport';
import { useCortex } from '../../state/CortexContext';
import { BottomSheet } from '../../ui/BottomSheet';

const ACCENT_PALETTE = ['#8b5cf6', '#3b82f6', '#10b981', '#f97316', '#ec4899'];

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const {
    vault,
    dispatch,
    setPinCode,
    importMarkdownFiles,
    restoreVaultFromJson,
    showToast,
  } = useCortex();
  const [pinDraft, setPinDraft] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const mdInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleMdImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const loaded: { name: string; content: string }[] = [];
    for (const file of Array.from(fileList)) {
      loaded.push({ name: file.name, content: await file.text() });
    }
    const count = await importMarkdownFiles(loaded);
    showToast(`${count} arquivo(s) Markdown importado(s).`);
    e.target.value = '';
  };

  const handleJsonImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      restoreVaultFromJson(text);
      showToast('Vault restaurado do backup JSON.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Backup JSON inválido.');
    }
    e.target.value = '';
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setConfirmReset(false);
        onClose();
      }}
      title="Ajustes do Cortex"
    >
      <div className="sheet-stack">
        <div className="sheet-section">
          <div className="sheet-section-label">Tema Visual</div>
          <div className="segmented" style={{ width: '100%' }}>
            {(
              [
                { id: 'obsidian', label: 'Obsidian' },
                { id: 'notion-light', label: 'Notion Claro' },
                { id: 'oled', label: 'OLED Black' },
              ] as { id: ThemeId; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                className={vault.settings.theme === t.id ? 'active' : ''}
                style={{ flex: 1 }}
                onClick={() =>
                  dispatch({ type: 'UPDATE_SETTINGS', patch: { theme: t.id } })
                }
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <div className="sheet-section-label">Cor & Tipografia</div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: 10 }}>
              {ACCENT_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    dispatch({ type: 'UPDATE_SETTINGS', patch: { accentColor: hex } })
                  }
                  style={{
                    width: 32,
                    height: 32,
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
                  type="button"
                  className={vault.settings.fontFamily === font ? 'active' : ''}
                  onClick={() =>
                    dispatch({ type: 'UPDATE_SETTINGS', patch: { fontFamily: font } })
                  }
                >
                  {font.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sheet-section">
          <div className="sheet-section-label">Portabilidade Obsidian (.md / .zip)</div>
          <div className="action-grid">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                exportVaultZip(vault.pages);
                showToast(`Exportado .zip com ${vault.pages.length} notas.`);
              }}
            >
              <FileArchive size={16} /> Exportar .zip
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                exportVaultBackupJson(vault);
                showToast('Backup JSON salvo.');
              }}
            >
              <Download size={16} /> Backup JSON
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => mdInputRef.current?.click()}
            >
              <Upload size={16} /> Importar .md
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => jsonInputRef.current?.click()}
            >
              <Upload size={16} /> Restaurar JSON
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

        <div className="sheet-section">
          <div className="sheet-section-label">Privacidade Local (PIN de 4+ dígitos)</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="password"
              inputMode="numeric"
              className="field-input"
              placeholder={vault.settings.pinEnabled ? 'Novo PIN...' : 'Ex: 1234'}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                if (pinDraft.trim().length >= 4) {
                  setPinCode(pinDraft);
                  setPinDraft('');
                  showToast('PIN de bloqueio ativado.');
                } else {
                  showToast('Use ao menos 4 números no PIN.');
                }
              }}
            >
              <Lock size={15} /> Ativar
            </button>
            {vault.settings.pinEnabled && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setPinCode(null);
                  showToast('PIN removido.');
                }}
              >
                Remover
              </button>
            )}
          </div>
        </div>

        <div className="sheet-section">
          {!confirmReset ? (
            <button
              type="button"
              className="btn-danger-outline"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={15} /> Resetar para Vault Inicial
            </button>
          ) : (
            <div className="confirm-bar">
              <span>Substituir notas atuais pelo Vault padrão?</span>
              <div className="confirm-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => {
                    dispatch({ type: 'RESET_VAULT' });
                    setConfirmReset(false);
                    showToast('Vault inicial restaurado.');
                  }}
                >
                  Confirmar Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
