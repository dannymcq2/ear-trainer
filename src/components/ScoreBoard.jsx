import { getAverageScore, getTypeAverage } from '../state/scoreStore.js';
import { getScoreTrend } from '../state/sessionHistory.js';

const TYPE_LABELS = {
  eq: 'EQ',
  level_match: 'Level Match',
  gain_stage: 'Gain Stage',
  level_rank: 'Level Rank',
  null_test: 'Null Test',
  comp: 'Compression',
};

export default function ScoreBoard({ stats, onClear }) {
  const trend = getScoreTrend(15);
  const avg = getAverageScore(stats);

  return (
    <section className="score-board">
      <header>
        <h2>Meter Bridge</h2>
        <button type="button" className="btn-ghost" onClick={onClear}>
          Zero
        </button>
      </header>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-value">{avg}</span>
          <span className="stat-label">Avg</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.totalAttempts}</span>
          <span className="stat-label">Passes</span>
        </div>
      </div>

      <div className="type-stats">
        <h3>By Drill</h3>
        <ul>
          {Object.entries(TYPE_LABELS).map(([type, label]) => {
            const typeAvg = getTypeAverage(stats, type);
            const attempts = stats.byType[type]?.attempts ?? 0;
            return (
              <li key={type}>
                <span>{label}</span>
                <span>
                  {typeAvg !== null ? `${typeAvg}%` : '—'} ({attempts})
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {trend.length > 0 && (
        <div className="score-trend">
          <h3>Level History</h3>
          <div className="trend-bars">
            {trend.map((point) => (
              <div
                key={point.index}
                className="trend-bar"
                title={`${TYPE_LABELS[point.type] ?? point.type}: ${point.score}`}
                style={{ height: `${point.score}%` }}
              />
            ))}
          </div>
        </div>
      )}

      {Object.keys(stats.eqBands).length > 0 && (
        <div className="eq-weakness">
          <h3>EQ Bands</h3>
          <ul>
            {Object.entries(stats.eqBands).map(([band, data]) => (
              <li key={band}>
                <span>{band}</span>
                <span>
                  {data.attempts > 0
                    ? `${Math.round((data.correct / data.attempts) * 100)}%`
                    : '—'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
