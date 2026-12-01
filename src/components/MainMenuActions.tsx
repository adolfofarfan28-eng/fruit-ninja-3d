import { BookOpen, Play, Trophy } from 'lucide-react';

interface MainMenuActionsProps {
  onPlay: () => void;
  onOpenInstructions: () => void;
  onOpenRecord: () => void;
}

export function MainMenuActions({
  onPlay,
  onOpenInstructions,
  onOpenRecord,
}: MainMenuActionsProps) {
  return (
    <nav
      aria-label="Menú principal"
      className="relative z-10 w-full px-4 sm:px-6 pb-safe pb-5 sm:pb-8 pointer-events-none"
    >
      <div className="max-w-md sm:max-w-lg mx-auto flex flex-col gap-3 sm:gap-3.5 pointer-events-auto">
        <button
          type="button"
          onClick={onPlay}
          className="group relative w-full min-h-[60px] sm:min-h-[66px] px-6 py-3.5 rounded-2xl bg-gradient-to-b from-amber-400 via-orange-500 to-red-600 text-white font-display font-bold text-xl sm:text-2xl tracking-wider shadow-[0_10px_30px_rgba(234,88,12,0.42),inset_0_1px_1px_rgba(255,255,255,0.45)] border border-amber-300/60 hover:brightness-110 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-3 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#070a12]"
        >
          <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-white shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
          <span>JUGAR</span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenInstructions}
            className="min-h-[54px] sm:min-h-[56px] px-4 py-3 rounded-2xl bg-[#0d1424]/92 border border-slate-700/85 text-slate-100 font-display font-semibold text-sm sm:text-base tracking-wide shadow-[0_8px_22px_rgba(0,0,0,0.55)] hover:bg-[#131d33] hover:border-cyan-400/70 hover:text-cyan-200 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <BookOpen className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>INSTRUCCIONES</span>
          </button>

          <button
            type="button"
            onClick={onOpenRecord}
            className="min-h-[54px] sm:min-h-[56px] px-4 py-3 rounded-2xl bg-[#0d1424]/92 border border-slate-700/85 text-slate-100 font-display font-semibold text-sm sm:text-base tracking-wide shadow-[0_8px_22px_rgba(0,0,0,0.55)] hover:bg-[#131d33] hover:border-amber-400/70 hover:text-amber-200 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <span>RÉCORD</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
