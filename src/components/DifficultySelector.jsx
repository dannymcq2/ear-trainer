const DIFFICULTIES = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

export default function DifficultySelector({ value, onChange, disabled }) {
  return (
    <div className="difficulty-selector">
      <span className="label">Intensity</span>
      <div className="difficulty-buttons">
        {DIFFICULTIES.map((d) => (
          <button
            key={d.id}
            type="button"
            className={value === d.id ? 'active' : ''}
            onClick={() => onChange(d.id)}
            disabled={disabled}
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}
