export const MATCH_DURATION_SECONDS = 60;
export const DIFFICULTY_STEP_SECONDS = 15;

export type DifficultyLevelNumber = 1 | 2 | 3 | 4;

export interface DifficultyConfig {
  level: DifficultyLevelNumber;
  name: 'Fácil' | 'Normal' | 'Difícil' | 'Experto';
  waveIntervalSec: number;
  minItemsPerWave: number;
  maxItemsPerWave: number;
  maxActiveItems: number;
  bombChance: number;
  maxBombsPerWave: number;
  speedMultiplier: number;
  spinMultiplier: number;
}

export const DIFFICULTY_LEVELS: Record<DifficultyLevelNumber, DifficultyConfig> = {
  1: {
    level: 1,
    name: 'Fácil',
    waveIntervalSec: 2.2,
    minItemsPerWave: 2,
    maxItemsPerWave: 3,
    maxActiveItems: 7,
    bombChance: 0.3,
    maxBombsPerWave: 1,
    speedMultiplier: 1.0,
    spinMultiplier: 1.0,
  },
  2: {
    level: 2,
    name: 'Normal',
    waveIntervalSec: 1.85,
    minItemsPerWave: 3,
    maxItemsPerWave: 4,
    maxActiveItems: 8,
    bombChance: 0.48,
    maxBombsPerWave: 1,
    speedMultiplier: 1.12,
    spinMultiplier: 1.12,
  },
  3: {
    level: 3,
    name: 'Difícil',
    waveIntervalSec: 1.55,
    minItemsPerWave: 3,
    maxItemsPerWave: 5,
    maxActiveItems: 9,
    bombChance: 0.65,
    maxBombsPerWave: 2,
    speedMultiplier: 1.24,
    spinMultiplier: 1.22,
  },
  4: {
    level: 4,
    name: 'Experto',
    waveIntervalSec: 1.32,
    minItemsPerWave: 4,
    maxItemsPerWave: 6,
    maxActiveItems: 10,
    bombChance: 0.78,
    maxBombsPerWave: 2,
    speedMultiplier: 1.36,
    spinMultiplier: 1.32,
  },
};

export function getDifficultyForElapsed(elapsedSeconds: number): DifficultyConfig {
  const clampedElapsed = Math.max(0, elapsedSeconds);
  const rawLevel = Math.floor(clampedElapsed / DIFFICULTY_STEP_SECONDS) + 1;
  const level = Math.min(4, Math.max(1, rawLevel)) as DifficultyLevelNumber;
  return DIFFICULTY_LEVELS[level];
}

export function formatRemainingTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
