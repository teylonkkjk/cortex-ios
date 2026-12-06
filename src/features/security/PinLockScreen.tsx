import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { useCortex } from '../../state/CortexContext';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinLockScreen() {
  const { tryUnlock } = useCortex();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (digit: string) => {
    setError('');
    const next = `${pin}${digit}`;
    setPin(next);
    if (next.length >= 4 && tryUnlock(next)) {
      return;
    }
    if (next.length >= 6) {
      setError('PIN incorreto.');
      setPin('');
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleManualUnlock = () => {
    if (!pin) return;
    if (!tryUnlock(pin)) {
      setError('PIN incorreto.');
      setPin('');
    }
  };

  return (
    <div className="pin-screen">
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          display: 'grid',
          placeItems: 'center',
          background: 'var(--accent-soft)',
          color: 'var(--cortex-accent)',
        }}
      >
        <Lock size={26} />
      </div>

      <div style={{ textAlign: 'center' }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 21 }}>Cortex Bloqueado</h2>
        <p className="muted-copy" style={{ margin: 0 }}>
          Digite seu PIN local para abrir seu vault.
        </p>
      </div>

      <div className="pin-dots">
        {[0, 1, 2, 3].map((idx) => (
          <span
            key={idx}
            className={`pin-dot ${pin.length > idx ? 'filled' : ''}`}
          />
        ))}
      </div>

      {error && (
        <div style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 600 }}>
          {error}
        </div>
      )}

      <div className="pin-keypad">
        {DIGITS.map((d) => (
          <button
            key={d}
            type="button"
            className="pin-key"
            onClick={() => handleDigit(d)}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          className="pin-key"
          style={{ fontSize: 14, fontWeight: 700 }}
          onClick={handleManualUnlock}
        >
          OK
        </button>
        <button type="button" className="pin-key" onClick={() => handleDigit('0')}>
          0
        </button>
        <button
          type="button"
          className="pin-key"
          aria-label="Apagar dígito"
          onClick={handleBackspace}
        >
          <Delete size={22} />
        </button>
      </div>
    </div>
  );
}
