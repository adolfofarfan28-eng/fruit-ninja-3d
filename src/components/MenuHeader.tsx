import { Music, Trophy, Volume2, VolumeX } from 'lucide-react';

interface MenuHeaderProps {
  bestScore: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export function MenuHeader({
  bestScore,
  musicEnabled,
  sfxEnabled,
  onToggleMusic,
  onToggleSfx,
}: MenuHeaderProps) {
  return (
    <header className="relative z-10 w-full pt-safe px-4 sm:px-8 pt-4 sm:pt-6 pointer-events-none">
      <div className="max-w-6xl mx-auto flex items-start justify-between gap-2 sm:gap-4">
        <div className="hidden sm:block sm:w-28 shrink-0" aria-hidden="true" />

        <div className="text-center flex-1 min-w-0">
          <div className="inline-block px-3 sm:px-4 py-1.5 rounded-2xl bg-[#070a12]/60 animate-modal-enter">
            <h1
              className="font-display font-bold tracking-wide text-white leading-none select-none"
              style={{
                fontSize: 'clamp(2.05rem, 6vw, 4.5rem)',
                textShadow: '0 6px 28px rgba(0, 0, 0, 0.9), 0 2px 6px rgba(245, 158, 11, 0.35)',
              }}
            >
              FRUIT NINJA{' '}
              <span className="bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                3D
              </span>
            </h1>
            <div className="mt-2 mx-auto h-0.5 w-32 sm:w-48 bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />
          </div>

          <div className="mt-2.5 flex justify-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#0d1424]/92 border border-amber-400/45 shadow-lg">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-slate-300">Récord:</span>
              <span className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
                {bestScore} pts
              </span>
            </div>
          </div>
        </div>

        {/* Controles independientes de Música y Efectos */}
        <div className="pointer-events-auto shrink-0 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleMusic}
            aria-pressed={musicEnabled}
            aria-label={musicEnabled ? 'Desactivar música' : 'Activar música'}
            title={musicEnabled ? 'Música: Activada' : 'Música: Desactivada'}
            className={`relative min-w-[44px] min-h-[44px] px-2.5 sm:px-3 h-11 sm:h-12 rounded-xl border active:scale-95 transition-all duration-150 flex items-center justify-center gap-1.5 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              musicEnabled
                ? 'bg-[#0d1424]/90 border-cyan-500/55 text-cyan-300 hover:border-cyan-400'
                : 'bg-[#0d1424]/85 border-slate-700/80 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Music className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="hidden md:inline text-xs font-semibold">Música</span>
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
            className={`min-w-[44px] min-h-[44px] px-2.5 sm:px-3 h-11 sm:h-12 rounded-xl border active:scale-95 transition-all duration-150 flex items-center justify-center gap-1.5 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              sfxEnabled
                ? 'bg-[#0d1424]/90 border-amber-400/55 text-amber-300 hover:border-amber-300'
                : 'bg-[#0d1424]/85 border-slate-700/80 text-slate-500 hover:text-slate-300'
            }`}
          >
            {sfxEnabled ? (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            )}
            <span className="hidden md:inline text-xs font-semibold">Efectos</span>
          </button>
        </div>
      </div>
    </header>
  );
}
