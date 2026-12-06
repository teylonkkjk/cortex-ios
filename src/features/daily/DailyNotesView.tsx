import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { formatDateKey } from '../../domain/markdown';
import { useCortex } from '../../state/CortexContext';

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function DailyNotesView() {
  const { vault, dispatch } = useCortex();
  const today = new Date();
  const todayKey = formatDateKey(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const { leadingEmpties, monthDays, monthLabel } = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const total = new Date(viewYear, viewMonth + 1, 0).getDate();
    const days = Array.from({ length: total }, (_, idx) => {
      const date = new Date(viewYear, viewMonth, idx + 1);
      return { day: idx + 1, key: formatDateKey(date) };
    });
    return {
      leadingEmpties: firstDay.getDay(),
      monthDays: days,
      monthLabel: firstDay.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      }),
    };
  }, [viewYear, viewMonth]);

  const dailyPages = useMemo(
    () =>
      vault.pages
        .filter((p) => p.isDaily)
        .sort((a, b) => (b.dailyDate || '').localeCompare(a.dailyDate || '')),
    [vault.pages]
  );

  const existingDates = useMemo(
    () => new Set(dailyPages.map((p) => p.dailyDate).filter(Boolean)),
    [dailyPages]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <div className="view-scroll">
      <div className="view-container">
        <div className="view-header">
          <div>
            <h2 className="view-title">Notas Diárias</h2>
            <p className="view-subtitle">
              Toque em qualquer dia do calendário para abrir ou criar sua nota.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => dispatch({ type: 'OPEN_OR_CREATE_DAILY', dateKey: todayKey })}
          >
            <Plus size={15} /> Hoje
          </button>
        </div>

        <div className="calendar-card">
          <div className="calendar-nav">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, textTransform: 'capitalize' }}>
              <CalendarDays size={16} color="var(--cortex-accent)" />
              <span>{monthLabel}</span>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="icon-btn"
                aria-label="Mês anterior"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Próximo mês"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <div className="calendar-weekdays">
            {WEEKDAYS.map((wd, idx) => (
              <div key={`${wd}-${idx}`} className="calendar-weekday">
                {wd}
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {Array.from({ length: leadingEmpties }).map((_, idx) => (
              <div key={`empty-${idx}`} className="calendar-cell empty" />
            ))}
            {monthDays.map((d) => {
              const hasNote = existingDates.has(d.key);
              const isToday = d.key === todayKey;
              return (
                <button
                  key={d.key}
                  type="button"
                  className={`calendar-cell ${isToday ? 'today' : ''}`}
                  onClick={() =>
                    dispatch({ type: 'OPEN_OR_CREATE_DAILY', dateKey: d.key })
                  }
                >
                  <span>{d.day}</span>
                  {hasNote && <span className="calendar-dot" />}
                </button>
              );
            })}
          </div>
        </div>

        <h3 style={{ fontSize: 15, marginBottom: 10 }}>
          Histórico recente ({dailyPages.length})
        </h3>
        <div className="record-card-list">
          {dailyPages.map((dp) => (
            <button
              key={dp.id}
              type="button"
              className="backlink-card"
              onClick={() => dispatch({ type: 'SELECT_PAGE', pageId: dp.id })}
            >
              <div className="backlink-source">
                {dp.icon} {dp.title}
              </div>
              <div className="backlink-snippet">
                {dp.blocks[0]?.content || `${dp.blocks.length} blocos`}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
