import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcadeScene3D,
  type GameMode,
  type SceneCallbacks,
  type SliceDiagnostics,
} from './components/ArcadeScene3D';
import {
  BladeTrailCanvas,
  type BladePoint,
  type ComboGlowEffect,
  type SlashFlash,
} from './components/BladeTrailCanvas';
import { GameHud, type GameOverSummary } from './components/GameHud';
import { MainMenuActions } from './components/MainMenuActions';
import { MenuHeader } from './components/MenuHeader';
import {
  InstructionsModal,
  loadPlayerRecord,
  RecordModal,
  saveLiveBestScore,
  saveMatchToRecord,
  type PlayerRecord,
} from './components/MenuModals';
import {
  DIFFICULTY_LEVELS,
  MATCH_DURATION_SECONDS,
  type DifficultyConfig,
  type DifficultyLevelNumber,
} from './three/difficulty';
import {
  getAudioPreferences,
  playArcadeTap,
  setMusicContext,
  setMusicEnabled,
  setSfxEnabled,
  unlockAudioSession,
} from './utils/audio';

type ActiveModal = 'none' | 'instructions' | 'record';

const INITIAL_DIAGNOSTICS: SliceDiagnostics = {
  motionActive: false,
  pointerCssX: 0,
  pointerCssY: 0,
  pointerNdcX: 0,
  pointerNdcY: 0,
  fruitsInScene: 0,
  intersectionsDetected: 0,
  fruitsSliced: 0,
  halvesGenerated: 0,
  lastDebugStage: 'En espera',
  lastError: 'Ninguno',
};

export default function App() {
  const [gameMode, setGameMode] = useState<GameMode>('menu');
  const [isPaused, setIsPaused] = useState(false);
  const [sessionId, setSessionId] = useState(1);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [musicEnabled, setMusicEnabledState] = useState(() => getAudioPreferences().musicEnabled);
  const [sfxEnabled, setSfxEnabledState] = useState(() => getAudioPreferences().sfxEnabled);
  const [record, setRecord] = useState<PlayerRecord>(() => loadPlayerRecord());
  const [bestScoreAtMatchStart, setBestScoreAtMatchStart] = useState(() => record.bestScore);

  // Active gameplay HUD state
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeRemaining, setTimeRemaining] = useState(MATCH_DURATION_SECONDS);
  const [difficulty, setDifficulty] = useState<DifficultyConfig>(DIFFICULTY_LEVELS[1]);
  const [difficultyBanner, setDifficultyBanner] = useState<{
    level: DifficultyLevelNumber;
    name: string;
    key: number;
  } | null>(null);
  const [bombHitKey, setBombHitKey] = useState(0);
  const [isScreenShaking, setIsScreenShaking] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [comboBanner, setComboBanner] = useState<{
    count: number;
    bonus: number;
    key: number;
  } | null>(null);
  const [gameOverSummary, setGameOverSummary] = useState<GameOverSummary | null>(null);
  const [diagnostics, setDiagnostics] = useState<SliceDiagnostics>(INITIAL_DIAGNOSTICS);

  const trailPointsRef = useRef<BladePoint[]>([]);
  const slashFlashesRef = useRef<SlashFlash[]>([]);
  const comboGlowsRef = useRef<ComboGlowEffect[]>([]);
  const comboTimerRef = useRef<number | null>(null);
  const diffTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const recordRef = useRef(record);
  recordRef.current = record;
  const bestScoreAtMatchStartRef = useRef(bestScoreAtMatchStart);
  bestScoreAtMatchStartRef.current = bestScoreAtMatchStart;

  const clearTimers = useCallback(() => {
    if (comboTimerRef.current) {
      window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    if (diffTimerRef.current) {
      window.clearTimeout(diffTimerRef.current);
      diffTimerRef.current = null;
    }
    if (shakeTimerRef.current) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const startNewGame = useCallback(() => {
    clearTimers();
    const baseline = recordRef.current.bestScore;
    bestScoreAtMatchStartRef.current = baseline;
    setBestScoreAtMatchStart(baseline);
    setActiveModal('none');
    setIsPaused(false);
    setScore(0);
    setLives(3);
    setTimeRemaining(MATCH_DURATION_SECONDS);
    setDifficulty(DIFFICULTY_LEVELS[1]);
    setDifficultyBanner(null);
    setBombHitKey(0);
    setIsScreenShaking(false);
    setShowHint(true);
    setComboBanner(null);
    setGameOverSummary(null);
    setDiagnostics(INITIAL_DIAGNOSTICS);
    setSessionId((prev) => prev + 1);
    setGameMode('playing');
  }, [clearTimers]);

  const handleTogglePause = useCallback(() => {
    if (gameMode !== 'playing' || gameOverSummary) return;
    playArcadeTap('secondary');
    setIsPaused((prev) => !prev);
  }, [gameMode, gameOverSummary]);

  // Pause automatically if tab/app is backgrounded, and allow Escape / P to toggle pause
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && gameMode === 'playing' && !gameOverSummary) {
        setIsPaused(true);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameMode !== 'playing' || gameOverSummary) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        playArcadeTap('secondary');
        setIsPaused((prev) => !prev);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [gameMode, gameOverSummary]);

  // Sync background music intensity/state with game mode & pause state
  useEffect(() => {
    if (gameMode === 'menu') {
      setMusicContext('menu');
    } else if (gameMode === 'gameover') {
      setMusicContext('gameover');
    } else if (isPaused) {
      setMusicContext('paused');
    } else {
      setMusicContext('playing');
    }
  }, [gameMode, isPaused]);

  const handleToggleMusic = () => {
    const nextMusic = !musicEnabled;
    setMusicEnabledState(nextMusic);
    setMusicEnabled(nextMusic);
    unlockAudioSession();
    playArcadeTap('secondary');
  };

  const handleToggleSfx = () => {
    const nextSfx = !sfxEnabled;
    setSfxEnabledState(nextSfx);
    setSfxEnabled(nextSfx);
    unlockAudioSession();
    if (nextSfx) {
      playArcadeTap('secondary');
    }
  };

  const handlePlay = () => {
    playArcadeTap('primary');
    startNewGame();
  };

  const handleExitToMenu = useCallback(() => {
    playArcadeTap('close');
    clearTimers();
    setIsPaused(false);
    setIsScreenShaking(false);
    setBombHitKey(0);
    setDifficultyBanner(null);
    setGameOverSummary(null);
    setComboBanner(null);
    setGameMode('menu');
  }, [clearTimers]);

  const handleOpenInstructions = () => {
    playArcadeTap('secondary');
    setActiveModal('instructions');
  };

  const handleOpenRecord = () => {
    playArcadeTap('secondary');
    setActiveModal('record');
  };

  const handleCloseModal = () => {
    playArcadeTap('close');
    setActiveModal('none');
  };

  const sceneCallbacks = useMemo<SceneCallbacks>(
    () => ({
      onScoreChange: (newScore: number) => {
        setScore(newScore);
        if (newScore > recordRef.current.bestScore) {
          const updated = saveLiveBestScore(recordRef.current, newScore);
          recordRef.current = updated;
          setRecord(updated);
        }
      },
      onLivesChange: (newLives: number) => {
        setLives(Math.max(0, newLives));
      },
      onTimeChange: (secondsRemaining: number) => {
        setTimeRemaining(Math.max(0, secondsRemaining));
      },
      onDifficultyChange: (nextDiff: DifficultyConfig) => {
        setDifficulty(nextDiff);
        if (nextDiff.level > 1) {
          setDifficultyBanner({ level: nextDiff.level, name: nextDiff.name, key: Date.now() });
          if (diffTimerRef.current) {
            window.clearTimeout(diffTimerRef.current);
          }
          diffTimerRef.current = window.setTimeout(() => {
            setDifficultyBanner(null);
          }, 2100);
        } else {
          setDifficultyBanner(null);
        }
      },
      onBombHit: () => {
        setBombHitKey((prev) => prev + 1);
        setIsScreenShaking(false);
        window.requestAnimationFrame(() => {
          setIsScreenShaking(true);
        });
        if (shakeTimerRef.current) {
          window.clearTimeout(shakeTimerRef.current);
        }
        shakeTimerRef.current = window.setTimeout(() => {
          setIsScreenShaking(false);
        }, 440);
      },
      onCombo: (count: number, bonus: number) => {
        setComboBanner({ count, bonus, key: Date.now() });
        if (comboTimerRef.current) {
          window.clearTimeout(comboTimerRef.current);
        }
        comboTimerRef.current = window.setTimeout(() => {
          setComboBanner(null);
        }, 1250);
      },
      onFirstSlice: () => {
        setShowHint(false);
      },
      onDiagnostics: (diag: SliceDiagnostics) => {
        setDiagnostics(diag);
      },
      onGameOver: ({ score: finalScore, fruitsSliced, combosCount, bestCombo, reason }) => {
        const { updated, isNewRecord } = saveMatchToRecord(
          recordRef.current,
          finalScore,
          bestCombo,
          fruitsSliced,
          bestScoreAtMatchStartRef.current
        );
        recordRef.current = updated;
        setRecord(updated);
        setIsPaused(false);
        setDifficultyBanner(null);
        setComboBanner(null);
        setGameMode('gameover');
        setGameOverSummary({
          score: finalScore,
          bestScore: updated.bestScore,
          isNewRecord,
          fruitsSliced,
          combosCount,
          bestCombo,
          reason,
        });
      },
    }),
    []
  );

  return (
    <main
      className={`relative w-full h-[100dvh] overflow-hidden flex flex-col justify-between bg-[#070a12] ${
        gameMode === 'playing' && !isPaused ? 'touch-none select-none' : ''
      } ${isScreenShaking ? 'animate-bomb-shake' : ''}`}
    >
      {/* Escena 3D principal (Menú + Arena de Corte) */}
      <ArcadeScene3D
        mode={gameMode}
        paused={isPaused}
        sessionId={sessionId}
        trailPointsRef={trailPointsRef}
        slashFlashesRef={slashFlashesRef}
        comboGlowsRef={comboGlowsRef}
        callbacks={sceneCallbacks}
      />

      {/* Trayectoria luminosa de corte y destellos */}
      <BladeTrailCanvas
        trailPointsRef={trailPointsRef}
        slashFlashesRef={slashFlashesRef}
        comboGlowsRef={comboGlowsRef}
        isActive={gameMode === 'playing' && !isPaused}
      />

      {gameMode === 'menu' ? (
        <>
          {/* Gradientes sutiles superior e inferior para legibilidad en menú */}
          <div
            className="pointer-events-none fixed inset-x-0 top-0 h-36 z-[5] bg-gradient-to-b from-[#070a12]/80 via-[#070a12]/35 to-transparent"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none fixed inset-x-0 bottom-0 h-52 z-[5] bg-gradient-to-t from-[#070a12]/88 via-[#070a12]/45 to-transparent"
            aria-hidden="true"
          />

          <MenuHeader
            bestScore={record.bestScore}
            musicEnabled={musicEnabled}
            sfxEnabled={sfxEnabled}
            onToggleMusic={handleToggleMusic}
            onToggleSfx={handleToggleSfx}
          />

          <div className="flex-1 pointer-events-none" aria-hidden="true" />

          <MainMenuActions
            onPlay={handlePlay}
            onOpenInstructions={handleOpenInstructions}
            onOpenRecord={handleOpenRecord}
          />

          <InstructionsModal
            isOpen={activeModal === 'instructions'}
            onClose={handleCloseModal}
          />
          <RecordModal
            isOpen={activeModal === 'record'}
            record={record}
            onClose={handleCloseModal}
          />
        </>
      ) : (
        <GameHud
          score={score}
          bestScore={record.bestScore}
          isNewRecordLive={bestScoreAtMatchStart > 0 && score > bestScoreAtMatchStart}
          lives={lives}
          maxLives={3}
          timeRemaining={timeRemaining}
          difficulty={difficulty}
          difficultyBanner={difficultyBanner}
          isPaused={isPaused}
          bombHitKey={bombHitKey}
          comboBanner={comboBanner}
          showHint={showHint}
          musicEnabled={musicEnabled}
          sfxEnabled={sfxEnabled}
          onTogglePause={handleTogglePause}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onExitToMenu={handleExitToMenu}
          gameOverSummary={gameOverSummary}
          diagnostics={diagnostics}
          onPlayAgain={() => {
            playArcadeTap('primary');
            startNewGame();
          }}
        />
      )}
    </main>
  );
}

