/**
 * Generates short royalty-free reference WAV clips for local development.
 * Run: npm run generate-tracks
 */
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(__dirname, '..', 'public', 'tracks');

const SAMPLE_RATE = 44100;
const DURATION = 8;

function writeWav(filename, samples) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (SAMPLE_RATE * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }

  writeFileSync(join(OUT_DIR, filename), buffer);
}

function generateTrack(type) {
  const total = SAMPLE_RATE * DURATION;
  const samples = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    let sample = 0;

    switch (type) {
      case 'full-mix':
        sample =
          0.25 * Math.sin(2 * Math.PI * 110 * t) +
          0.2 * Math.sin(2 * Math.PI * 220 * t) +
          0.15 * Math.sin(2 * Math.PI * 440 * t) +
          0.1 * Math.sin(2 * Math.PI * 880 * t) +
          0.08 * Math.sin(2 * Math.PI * 1320 * t);
        if (Math.floor(t * 2) % 2 === 0) sample += 0.15 * Math.sin(2 * Math.PI * 55 * t);
        break;
      case 'drums': {
        const beat = t % 0.5;
        if (beat < 0.05) sample = 0.8 * Math.exp(-beat * 80) * Math.sin(2 * Math.PI * 80 * t);
        else if (beat > 0.25 && beat < 0.3)
          sample = 0.5 * Math.exp(-(beat - 0.25) * 100) * Math.sin(2 * Math.PI * 200 * t);
        break;
      }
      case 'bass':
        sample = 0.5 * Math.sin(2 * Math.PI * 55 * t) + 0.2 * Math.sin(2 * Math.PI * 110 * t);
        break;
      case 'vocals':
        sample =
          0.3 * Math.sin(2 * Math.PI * 330 * t) +
          0.2 * Math.sin(2 * Math.PI * 440 * t) +
          0.1 * Math.sin(2 * Math.PI * 550 * t);
        break;
      default:
        sample = 0.3 * Math.sin(2 * Math.PI * 440 * t);
    }

    const env = 0.9 + 0.1 * Math.sin(2 * Math.PI * 0.25 * t);
    samples[i] = sample * env * 0.6;
  }

  return samples;
}

mkdirSync(OUT_DIR, { recursive: true });

const tracks = ['full-mix', 'drums', 'bass', 'vocals'];
for (const name of tracks) {
  writeWav(`${name}.wav`, generateTrack(name));
  console.log(`Wrote ${name}.wav`);
}

console.log('Done — reference tracks ready in public/tracks/');
