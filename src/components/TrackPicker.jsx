import { TRACKS } from '../data/tracks.js';

export default function TrackPicker({ value, onChange, disabled }) {
  return (
    <div className="track-picker">
      <label htmlFor="track-select">Source</label>
      <select
        id="track-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">Random</option>
        {TRACKS.map((track) => (
          <option key={track.id} value={track.id}>
            {track.name}
          </option>
        ))}
      </select>
    </div>
  );
}
