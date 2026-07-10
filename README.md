# Ear Trainer

A personal ear-training web app for practicing EQ identification, compression, gain staging, level matching, level ranking, and null tests.

## Stack

- **Frontend:** React + Vite, plain CSS
- **Audio:** Web Audio API (`BiquadFilterNode`, `DynamicsCompressorNode`, `GainNode`, `AnalyserNode`)
- **Storage:** localStorage (scores, session history)

## Quick Start

```bash
npm install
npm run generate-tracks   # create reference WAV clips in public/tracks/
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173`).

## Challenge Types

| Type | Description |
|------|-------------|
| **EQ** | Identify which frequency band was boosted or cut |
| **Level Match** | Adjust a dB fader to match a reference clip |
| **Gain Stage** | Find which stage (track/bus/master) is mis-gained |
| **Level Rank** | Rank stems loudest to quietest |
| **Null Test** | Cancel original + inverted signal using a gain knob |
| **Compression** | Identify compression amount via A/B |

## Project Structure

```
src/
  components/   Challenge, ScoreBoard, TrackPicker, DifficultySelector
  audio/        eqEngine, compEngine, gainEngine, playback
  state/        scoreStore, sessionHistory, challengeGenerator
  data/         tracks catalog
public/tracks/  reference audio clips
```

## Build

```bash
npm run build
npm run preview
```
