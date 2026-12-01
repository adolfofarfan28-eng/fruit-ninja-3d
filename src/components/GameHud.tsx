import { Clock, Heart, Home, Music, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { formatRemainingTime, type DifficultyConfig, type DifficultyLevelNumber } from '../three/difficulty';
import type { SliceDiagnostics } from './ArcadeScene3D';

export interface GameOverSummary {
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  fruitsSliced: number;
  combosCount: number;
  bestCombo: number;
  reason: 'bomb' | 'lives' | 'time';
}

interface GameHudProps {
  score: number;
  bestScore: number;
  isNewRecordLive: boolean;
  lives: number;
  maxLives: number;
  timeRemaining: number;
  difficulty: DifficultyConfig;
  difficultyBanner: { level: DifficultyLevelNumber; name: string; key: number } | null;
  isPaused: boolean;
  bombHitKey: number;
  comboBanner: { count: number; bonus: number; key: number } | null;
  showHint: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  onTogglePause: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onExitToMenu: () => void;
  gameOverSummary: GameOverSummary | null;
  onPlayAgain: () => void;
  diagnostics: SliceDiagnostics;
}

const LEVEL_STYLES: Record<
  DifficultyLevelNumber,
  { badge: string; dot: string; bannerBorder: string; bannerText: string }
> = {
  1: {
    badge: 'text-emerald-300 border-emerald-500/45 bg-emerald-500/12',
    dot: 'bg-emerald-400',
    bannerBorder: 'border-emerald-400/70',
    bannerText: 'text-emerald-300',
  },
  2: {
    badge: 'text-cyan-300 border-cyan-500/45 bg-cyan-500/12',
    dot: 'bg-cyan-400',
    bannerBorder: 'border-cyan-400/70',
    bannerText: 'text-cyan-300',
  },
  3: {
    badge: 'text-amber-300 border-amber-500/50 bg-amber-500/14',
    dot: 'bg-amber-400',
    bannerBorder: 'border-amber-400/75',
    bannerText: 'text-amber-300',
  },
  4: {
    badge: 'text-rose-300 border-rose-500/55 bg-rose-500/16',
    dot: 'bg-rose-400',
    bannerBorder: 'border-rose-400/80',
    bannerText: 'text-rose-300',
  },
};

export function GameHud({
  score,
  bestScore,
  isNewRecordLive,
  lives,
  maxLives,
  timeRemaining,
  difficulty,
  difficultyBanner,
  isPaused,
  bombHitKey,
  comboBanner,
  showHint,
  musicEnabled,
  sfxEnabled,
  onTogglePause,
  onToggleMusic,
  onToggleSfx,
  onExitToMenu,
  gameOverSummary,
  onPlayAgain,
  diagnostics,
}: GameHudProps) {
  const isCriticalTime = timeRemaining <= 10;
  const isWarningTime = timeRemaining <= 15 && timeRemaining > 10;
  const levelStyle = LEVEL_STYLES[difficulty.level];
  const canPause = !gameOverSummary;

  return (
    <>
      {/* Top Active Gameplay HUD */}
      <header className="relative z-30 w-full pt-safe px-3 sm:px-8 pt-3 sm:pt-5 pointer-events-none">
        <div className="max-w-6xl mx-auto flex flex-wrap items-start justify-between gap-2 sm:gap-3">
          {/* Score */}
          <div className="order-1 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl bg-[#0b1120]/88 border border-slate-700/75 shadow-lg">
            <p className="text-[11px] sm:text-xs font-medium text-slate-400 leading-none">Puntuación</p>
            <p
              key={score}
              className={`mt-1 inline-block origin-left font-mono-num text-xl sm:text-3xl font-bold text-amber-300 leading-none ${
                score > 0 ? 'animate-score-bump' : ''
              }`}
            >
              {score}
            </p>
            <p className="mt-1 font-mono-num text-[10px] sm:text-[11px] text-slate-400 leading-none">
              Récord: {Math.max(score, bestScore)}
            </p>
          </div>

          {/* Center: Countdown Timer + Difficulty Level + 3 Hearts */}
          <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-2 sm:gap-3">
            {/* Timer & Difficulty */}
            <div
              aria-label={`Tiempo restante: ${formatRemainingTime(timeRemaining)}. Nivel ${difficulty.level}: ${difficulty.name}`}
              className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-2xl bg-[#0b1120]/90 border shadow-lg flex items-center gap-2.5 sm:gap-3 ${
                isCriticalTime
                  ? 'border-rose-500/75 shadow-[0_0_16px_rgba(244,63,94,0.28)]'
                  : isWarningTime
                    ? 'border-amber-400/70'
                    : 'border-slate-700/75'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Clock
                  className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                    isCriticalTime ? 'text-rose-400' : isWarningTime ? 'text-amber-400' : 'text-cyan-300'
                  }`}
                />
                <span
                  className={`font-mono-num text-xl sm:text-2xl font-bold leading-none ${
                    isCriticalTime ? 'text-rose-300' : isWarningTime ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {formatRemainingTime(timeRemaining)}
                </span>
              </div>

              <div className="h-6 w-px bg-slate-700/80" aria-hidden="true" />

              <div className={`px-2 py-1 rounded-lg border text-[11px] sm:text-xs font-semibold leading-none flex items-center gap-1.5 ${levelStyle.badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${levelStyle.dot}`} aria-hidden="true" />
                <span>
                  Nivel {difficulty.level} · {difficulty.name}
                </span>
              </div>
            </div>

            {/* 3 Hearts / Lives */}
            <div
              aria-label={`Vidas: ${lives} de ${maxLives}`}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-2xl bg-[#0b1120]/88 border border-slate-700/75 shadow-lg"
            >
              {Array.from({ length: maxLives }).map((_, idx) => {
                const hasLife = idx < lives;
                return (
                  <div
                    key={idx}
                    className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center border transition-all duration-200 ${
                      hasLife
                        ? 'bg-rose-500/18 border-rose-500/60 text-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.28)]'
                        : 'bg-slate-900/80 border-slate-700/70 text-slate-600'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 sm:w-5 sm:h-5 transition-transform duration-200 ${
                        hasLife ? 'fill-rose-500 text-rose-400 scale-100' : 'fill-transparent text-slate-600 scale-90'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pause, Music, SFX & Exit Controls */}
          <div className="order-2 sm:order-3 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
            {canPause && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={isPaused ? 'Continuar partida' : 'Pausar partida'}
                title={isPaused ? 'Continuar' : 'Pausar'}
                className={`min-w-[44px] min-h-[44px] h-11 px-2.5 sm:px-3.5 rounded-xl border active:scale-95 transition-all duration-150 flex items-center justify-center gap-1.5 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isPaused
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-[#0b1120]/90 border-slate-700/80 text-slate-100 hover:text-amber-300 hover:border-amber-400/60'
                }`}
              >
                {isPaused ? <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" /> : <Pause className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />}
                <span className="font-display font-bold text-xs tracking-wide">
                  {isPaused ? 'CONTINUAR' : 'PAUSAR'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={musicEnabled}
              aria-label={musicEnabled ? 'Desactivar música' : 'Activar música'}
              title={musicEnabled ? 'Música: Activada' : 'Música: Desactivada'}
              className={`relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border active:scale-95 transition-all duration-150 flex items-center justify-center shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                musicEnabled
                  ? 'bg-[#0b1120]/90 border-cyan-500/55 text-cyan-300 hover:border-cyan-400'
                  : 'bg-[#0b1120]/85 border-slate-700/80 text-slate-500 hover:text-slate-300'
              }`}
            >
              <Music className="w-5 h-5" />
              {!musicEnabled && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute w-6 h-0.5 bg-slate-400 rotate-45 rounded-full"
                />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              aria-pressed={sfxEnabled}
              aria-label={sfxEnabled ? 'Desactivar efectos de sonido' : 'Activar efectos de sonido'}
              title={sfxEnabled ? 'Efectos: Activados' : 'Efectos: Desactivados'}
              className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border active:scale-95 transition-all duration-150 flex items-center justify-center shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                sfxEnabled
                  ? 'bg-[#0b1120]/90 border-amber-400/55 text-amber-300 hover:border-amber-300'
                  : 'bg-[#0b1120]/85 border-slate-700/80 text-slate-500 hover:text-slate-300'
              }`}
            >
              {sfxEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={onExitToMenu}
              aria-label="Volver al menú principal"
              title="Menú principal"
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-[#0b1120]/90 border border-slate-700/80 text-slate-200 hover:text-cyan-300 hover:border-cyan-400/60 active:scale-95 transition-all duration-150 flex items-center justify-center shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Home className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live New Record Callout */}
        {isNewRecordLive && !gameOverSummary && !isPaused && (
          <div className="mt-2.5 flex justify-center">
            <div className="animate-new-record-pop inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-[#131b2e]/95 border border-amber-400/70 shadow-[0_6px_18px_rgba(245,158,11,0.28)]">
              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-display font-bold text-xs sm:text-sm tracking-wider text-amber-300">
                ¡NUEVO RÉCORD!
              </span>
            </div>
          </div>
        )}

        {/* Difficulty Increase Notification */}
        {difficultyBanner && !gameOverSummary && !isPaused && (
          <div key={difficultyBanner.key} className="mt-2.5 flex justify-center">
            <div
              role="status"
              className={`animate-combo-pop px-4 py-2 rounded-xl bg-[#0d1322]/96 border ${
                LEVEL_STYLES[difficultyBanner.level].bannerBorder
              } shadow-[0_10px_28px_rgba(0,0,0,0.6)] text-center`}
            >
              <p
                className={`font-display font-bold text-sm sm:text-lg tracking-wider ${
                  LEVEL_STYLES[difficultyBanner.level].bannerText
                }`}
              >
                ¡DIFICULTAD NIVEL {difficultyBanner.level}: {difficultyBanner.name.toUpperCase()}!
              </p>
              <p className="text-[11px] sm:text-xs text-slate-300">
                Aumenta la velocidad, frecuencia de frutas y bombas
              </p>
            </div>
          </div>
        )}

        {/* Combo Callout con brillo dorado */}
        {comboBanner && !gameOverSummary && !isPaused && (
          <div key={comboBanner.key} className="mt-2.5 flex justify-center">
            <div className="animate-combo-glow px-5 py-2 rounded-xl bg-gradient-to-r from-[#1a1608]/95 via-[#2a1f0b]/95 to-[#1a1608]/95 border border-amber-300/85">
              <p className="font-display font-bold text-lg sm:text-2xl tracking-wider text-amber-300 drop-shadow-[0_2px_10px_rgba(251,191,36,0.55)]">
                ¡COMBO x{comboBanner.count}!{' '}
                <span className="text-white text-base sm:text-lg">+{comboBanner.bonus} pts</span>
              </p>
            </div>
          </div>
        )}
      </header>

      {/* Panel temporal de diagnóstico de corte */}
      <aside
        aria-label="Panel temporal de diagnóstico"
        className="pointer-events-none fixed left-3 sm:left-8 top-36 sm:top-28 z-30 max-w-[270px] sm:max-w-xs rounded-xl bg-[#070a12]/92 border border-cyan-500/45 px-3 py-2.5 text-[11px] sm:text-xs font-mono-num text-slate-200 shadow-lg"
      >
        <p className="text-[10px] uppercase tracking-wider text-cyan-300 font-semibold mb-1.5">
          Diagnóstico de corte (temporal)
        </p>
        <div className="space-y-1">
          <p className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Movimiento:</span>
            <span className={diagnostics.motionActive ? 'text-emerald-400 font-bold' : 'text-slate-300 font-semibold'}>
              {diagnostics.motionActive ? 'ACTIVO' : 'INACTIVO'}
            </span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Puntero:</span>
            <span className="text-amber-300">
              ({diagnostics.pointerCssX}, {diagnostics.pointerCssY}) · NDC ({diagnostics.pointerNdcX.toFixed(2)},{' '}
              {diagnostics.pointerNdcY.toFixed(2)})
            </span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Frutas en escena:</span>
            <span className="text-white font-semibold">{diagnostics.fruitsInScene}</span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Intersecciones:</span>
            <span className="text-cyan-300 font-semibold">{diagnostics.intersectionsDetected}</span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Frutas cortadas:</span>
            <span className="text-emerald-300 font-semibold">{diagnostics.fruitsSliced}</span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Mitades 3D:</span>
            <span className="text-amber-200 font-semibold">{diagnostics.halvesGenerated}</span>
          </p>
          <p className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-800/90 text-[10px] sm:text-[11px]">
            <span className="text-slate-400">Estado:</span>
            <span className="text-cyan-200 font-bold">{diagnostics.lastDebugStage}</span>
          </p>
          <p className="text-[10px] sm:text-[11px]">
            <span className="text-slate-400">Último error: </span>
            <span className={diagnostics.lastError === 'Ninguno' ? 'text-slate-300' : 'text-red-400 font-semibold'}>
              {diagnostics.lastError}
            </span>
          </p>
        </div>
      </aside>

      {/* Subtle bottom instruction hint */}
      {showHint && !gameOverSummary && !isPaused && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 pb-safe z-30 flex justify-center px-4">
          <div className="px-4 py-2 rounded-xl bg-[#0b1120]/85 border border-slate-700/70">
            <p className="text-xs sm:text-sm font-medium text-slate-200 text-center">
              Desliza el dedo o mouse para cortar frutas · Evita las bombas
            </p>
          </div>
        </div>
      )}

      {/* Destello visual al explotar una bomba */}
      {bombHitKey > 0 && (
        <div
          key={bombHitKey}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 animate-bomb-flash bg-[radial-gradient(circle_at_center,rgba(249,115,22,0.22)_0%,rgba(220,38,38,0.52)_100%)]"
        />
      )}

      {/* Pause Overlay */}
      {isPaused && !gameOverSummary && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="animate-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-[#04060c]/82"
        >
          <div className="animate-modal-enter w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0d1322] border border-cyan-500/45 shadow-[0_24px_64px_rgba(0,0,0,0.9)] p-5 sm:p-7 pb-safe text-slate-100">
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-4" aria-hidden="true" />

            <div className="text-center">
              <p className="text-xs sm:text-sm font-medium text-cyan-300">Cronómetro detenido</p>
              <h2
                id="pause-title"
                className="mt-1 font-display font-bold text-2xl sm:text-3xl tracking-wide text-white"
              >
                JUEGO EN PAUSA
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Puntuación</p>
                <p className="mt-1 font-mono-num text-xl font-bold text-amber-300">{score}</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Tiempo</p>
                <p className="mt-1 font-mono-num text-xl font-bold text-white">
                  {formatRemainingTime(timeRemaining)}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Nivel</p>
                <p className="mt-1 font-display text-sm sm:text-base font-bold text-cyan-300">
                  {difficulty.level} · {difficulty.name}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full min-h-[56px] px-5 py-3 rounded-2xl bg-gradient-to-b from-amber-400 via-orange-500 to-red-600 text-white font-display font-bold text-lg tracking-wider shadow-[0_8px_24px_rgba(234,88,12,0.4)] hover:brightness-110 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Play className="w-5 h-5 fill-current shrink-0" />
                <span>CONTINUAR</span>
              </button>

              <button
                type="button"
                onClick={onExitToMenu}
                className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-slate-800/90 border border-slate-700 text-slate-100 font-display font-semibold text-base tracking-wide hover:bg-slate-800 hover:border-slate-500 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Home className="w-5 h-5 shrink-0" />
                <span>SALIR</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {gameOverSummary && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
          className="animate-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-[#04060c]/82"
        >
          <div className="animate-modal-enter w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0d1322] border border-amber-500/45 shadow-[0_24px_64px_rgba(0,0,0,0.9)] p-5 sm:p-7 pb-safe text-slate-100">
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-4" aria-hidden="true" />

            <div className="text-center">
              <p className="text-xs sm:text-sm font-medium text-orange-400">
                {gameOverSummary.reason === 'time'
                  ? '¡Se acabó el tiempo!'
                  : gameOverSummary.reason === 'bomb'
                    ? 'Has cortado una bomba'
                    : 'Te quedaste sin vidas'}
              </p>
              <h2
                id="gameover-title"
                className="mt-1 font-display font-bold text-3xl sm:text-4xl tracking-wider text-white drop-shadow-[0_4px_14px_rgba(249,115,22,0.35)]"
              >
                GAME OVER
              </h2>
            </div>

            <div
              className={`mt-5 p-5 rounded-2xl text-center transition-all ${
                gameOverSummary.isNewRecord
                  ? 'animate-combo-glow bg-gradient-to-b from-[#231a09] to-[#131b2e] border border-amber-400/80 shadow-[0_0_28px_rgba(251,191,36,0.3)]'
                  : 'bg-[#131b2e] border border-slate-800'
              }`}
            >
              {gameOverSummary.isNewRecord && (
                <div className="animate-new-record-pop mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400/18 border border-amber-400/65 text-xs sm:text-sm font-display font-bold tracking-wider text-amber-300">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>¡NUEVO RÉCORD!</span>
                </div>
              )}
              <p className="text-xs text-slate-400">Puntaje obtenido</p>
              <p className="mt-1 font-mono-num text-4xl sm:text-5xl font-bold text-amber-300">
                {gameOverSummary.score}
              </p>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Récord máximo</p>
                <p className="mt-1 font-mono-num text-lg font-bold text-amber-300">
                  {gameOverSummary.bestScore}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Frutas cortadas</p>
                <p className="mt-1 font-mono-num text-lg font-bold text-white">
                  {gameOverSummary.fruitsSliced}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Combos conseguidos</p>
                <p className="mt-1 font-mono-num text-lg font-bold text-cyan-300">
                  {gameOverSummary.combosCount}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
                <p className="text-xs text-slate-400">Combo máximo</p>
                <p className="mt-1 font-mono-num text-lg font-bold text-white">
                  {gameOverSummary.bestCombo > 0 ? `${gameOverSummary.bestCombo}x` : '0'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full min-h-[56px] px-5 py-3 rounded-2xl bg-gradient-to-b from-amber-400 via-orange-500 to-red-600 text-white font-display font-bold text-lg tracking-wider shadow-[0_8px_24px_rgba(234,88,12,0.4)] hover:brightness-110 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <RotateCcw className="w-5 h-5 shrink-0" />
                <span>VOLVER A JUGAR</span>
              </button>

              <button
                type="button"
                onClick={onExitToMenu}
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-slate-800/90 border border-slate-700 text-slate-200 font-display font-semibold text-base tracking-wide hover:bg-slate-800 hover:border-slate-500 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Home className="w-5 h-5 shrink-0" />
                <span>MENÚ PRINCIPAL</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

