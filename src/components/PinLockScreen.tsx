import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';

interface PinLockScreenProps {
  onUnlock: (pin: string) => boolean;
}

export function PinLockScreen({ onUnlock }: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onUnlock(pin)) {
      setError('PIN incorreto. Tente novamente.');
      setPin('');
    }
  };

  return (
    <div className="pin-screen">
      <form className="pin-card" onSubmit={handleSubmit}>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            margin: '0 auto 14px',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--accent-soft)',
            color: 'var(--cortex-accent)',
          }}
        >
          <Lock size={24} />
        </div>
        <h2 style={{ margin: '0 0 6px', fontSize: 20 }}>Cortex Bloqueado</h2>
        <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Digite seu PIN local para abrir seu vault.
        </p>
        <input
          type="password"
          inputMode="numeric"
          className="field-input"
          placeholder="••••"
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            setError('');
          }}
          autoFocus
          style={{ textAlign: 'center', letterSpacing: '0.35em', marginBottom: 12 }}
        />
        {error && (
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#f87171' }}>{error}</p>
        )}
        <button type="submit" className="btn-primary" style={{ width: '100%' }}>
          Desbloquear Vault
        </button>
      </form>
    </div>
  );
}
