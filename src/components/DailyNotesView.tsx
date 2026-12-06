import { useMemo } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { formatDateKey } from '../core/markdownEngine';
import type { NotePage } from '../core/types';

interface DailyNotesViewProps {
  pages: NotePage[];
  onOpenDaily: (dateKey: string) => void;
  onSelectPage: (pageId: string) => void;
}

export function DailyNotesView({
  pages,
  onOpenDaily,
  onSelectPage,
}: DailyNotesViewProps) {
  const today = new Date();
  const todayKey = formatDateKey(today);

  const monthDays = useMemo(() => {
    const year = today.getFullYear();
    const month = today.getMonth();
    const total = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: total }, (_, idx) => {
      const date = new Date(year, month, idx + 1);
      return {
        day: idx + 1,
        key: formatDateKey(date),
      };
    });
  }, [today.getFullYear(), today.getMonth()]);

  const dailyPages = useMemo(
    () =>
      pages
        .filter((p) => p.isDaily)
        .sort((a, b) => (b.dailyDate || '').localeCompare(a.dailyDate || '')),
    [pages]
  );

  const existingDates = useMemo(
    () => new Set(dailyPages.map((p) => p.dailyDate).filter(Boolean)),
    [dailyPages]
  );

  return (
    <div className="view-container">
      <div className="view-header">
        <div>
          <h2 className="view-title">Notas Diárias</h2>
          <p className="view-subtitle">
            Diário estilo Obsidian: clique em qualquer dia para abrir ou criar a nota automática.
          </p>
        </div>
        <button className="btn-primary" onClick={() => onOpenDaily(todayKey)}>
          <Plus size={15} /> Abrir Hoje ({todayKey})
        </button>
      </div>

      <div
        style={{
          padding: 16,
          borderRadius: 16,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
          <CalendarDays size={16} color="var(--cortex-accent)" />
          <span>
            {today.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
          </span>
        </div>
        <div className="calendar-grid">
          {monthDays.map((d) => {
            const hasNote = existingDates.has(d.key);
            const isToday = d.key === todayKey;
            return (
              <button
                key={d.key}
                className={`calendar-cell ${isToday ? 'today' : ''}`}
                onClick={() => onOpenDaily(d.key)}
              >
                <span>{d.day}</span>
                {hasNote && <span className="calendar-dot" />}
              </button>
            );
          })}
        </div>
      </div>

      <h3 style={{ fontSize: 15, marginBottom: 10 }}>Histórico recente</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {dailyPages.map((dp) => (
          <button
            key={dp.id}
            className="backlink-card"
            style={{ marginTop: 0 }}
            onClick={() => onSelectPage(dp.id)}
          >
            <div style={{ fontWeight: 600 }}>
              {dp.icon} {dp.title}
            </div>
            <div className="backlink-snippet">
              {dp.blocks[0]?.content || `${dp.blocks.length} blocos`}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
