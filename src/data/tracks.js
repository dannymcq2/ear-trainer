export const TRACKS = [
  {
    id: 'full-mix',
    name: 'Full Mix',
    file_url: '/tracks/full-mix.wav',
    tags: ['mix', 'pop'],
  },
  {
    id: 'drums',
    name: 'Drums',
    file_url: '/tracks/drums.wav',
    tags: ['drums', 'percussion'],
  },
  {
    id: 'bass',
    name: 'Bass',
    file_url: '/tracks/bass.wav',
    tags: ['bass', 'low-end'],
  },
  {
    id: 'vocals',
    name: 'Vocals',
    file_url: '/tracks/vocals.wav',
    tags: ['vocals', 'mid'],
  },
];

export function getTrackById(id) {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
