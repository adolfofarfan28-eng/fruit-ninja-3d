import { Clock, Flame, ShieldAlert, Swords, Trophy } from 'lucide-react';
import { GameModal } from './GameModal';

export interface PlayerRecord {
  bestScore: number;
  bestCombo: number;
  gamesPlayed: number;
  fruitsSliced: number;
}

export const DEFAULT_RECORD: PlayerRecord = {
  bestScore: 0,
  bestCombo: 0,
  gamesPlayed: 0,
  fruitsSliced: 0,
};

const STORAGE_KEY = 'fruit_ninja_3d_record_v1';

export function loadPlayerRecord(): PlayerRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_RECORD;
    const parsed = JSON.parse(raw) as Partial<PlayerRecord>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestCombo: typeof parsed.bestCombo === 'number' ? parsed.bestCombo : 0,
      gamesPlayed: typeof parsed.gamesPlayed === 'number' ? parsed.gamesPlayed : 0,
      fruitsSliced: typeof parsed.fruitsSliced === 'number' ? parsed.fruitsSliced : 0,
    };
  } catch {
    return DEFAULT_RECORD;
  }
}

export function saveLiveBestScore(current: PlayerRecord, score: number): PlayerRecord {
  if (score <= current.bestScore) return current;
  const updated: PlayerRecord = {
    ...current,
    bestScore: score,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function saveMatchToRecord(
  current: PlayerRecord,
  score: number,
  bestComboInMatch: number,
  fruitsSlicedInMatch: number,
  previousBestScore = current.bestScore
): { updated: PlayerRecord; isNewRecord: boolean } {
  const isNewRecord = score > previousBestScore && score > 0;
  const updated: PlayerRecord = {
    bestScore: Math.max(current.bestScore, score),
    bestCombo: Math.max(current.bestCombo, bestComboInMatch),
    gamesPlayed: current.gamesPlayed + 1,
    fruitsSliced: current.fruitsSliced + fruitsSlicedInMatch,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return { updated, isNewRecord };
}

interface InstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InstructionsModal({ isOpen, onClose }: InstructionsModalProps) {
  const rules = [
    {
      icon: <Swords className="w-5 h-5 text-cyan-300 shrink-0" />,
      title: 'Corta las frutas en el aire',
      description:
        'Desliza el dedo o arrastra el cursor para sumar 10 pts por fruta normal y 20 o 30 pts con frutas especiales (Fresa y Piña).',
    },
    {
      icon: <Flame className="w-5 h-5 text-amber-400 shrink-0" />,
      title: 'Encadena combos en un movimiento',
      description:
        'Corta 3 o más frutas con un solo trazo limpio para activar ¡COMBO! y ganar puntos adicionales.',
    },
    {
      icon: <Clock className="w-5 h-5 text-emerald-400 shrink-0" />,
      title: '60 segundos y dificultad progresiva',
      description:
        'Cada partida dura 60 segundos. Cada 15 segundos sube el nivel (Fácil, Normal, Difícil y Experto) aumentando la velocidad y frecuencia.',
    },
    {
      icon: <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />,
      title: 'Evita cortar las bombas',
      description:
        'Comienzas con 3 vidas (corazones). Si cortas una bomba perderás una vida y explotará; al llegar a 0 vidas termina la partida.',
    },
  ];

  return (
    <GameModal isOpen={isOpen} title="INSTRUCCIONES" accentColor="cyan" onClose={onClose}>
      <div className="space-y-4">
        {rules.map((rule) => (
          <div
            key={rule.title}
            className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#131b2e] border border-slate-800/90"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700/80 flex items-center justify-center shrink-0">
              {rule.icon}
            </div>
            <div>
              <h3 className="font-semibold text-base text-white">{rule.title}</h3>
              <p className="mt-1 text-sm text-slate-300 leading-relaxed">{rule.description}</p>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onClose}
        className="mt-6 w-full min-h-[52px] rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-base tracking-wide active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
      >
        ENTENDIDO
      </button>
    </GameModal>
  );
}

interface RecordModalProps {
  isOpen: boolean;
  record: PlayerRecord;
  onClose: () => void;
}

export function RecordModal({ isOpen, record, onClose }: RecordModalProps) {
  const hasHistory = record.gamesPlayed > 0;

  return (
    <GameModal isOpen={isOpen} title="RÉCORD PERSONAL" accentColor="amber" onClose={onClose}>
      <div className="p-5 rounded-2xl bg-[#131b2e] border border-amber-500/30 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center mx-auto">
          <Trophy className="w-6 h-6 text-amber-400" />
        </div>
        <p className="mt-3 text-sm text-slate-400">Puntuación máxima</p>
        <p className="mt-1 font-mono-num text-4xl sm:text-5xl font-bold text-amber-300">
          {record.bestScore} <span className="text-lg font-normal text-amber-400/80">pts</span>
        </p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
        <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
          <p className="text-xs text-slate-400">Mejor combo</p>
          <p className="mt-1 font-mono-num text-xl font-bold text-white">{record.bestCombo}x</p>
        </div>
        <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
          <p className="text-xs text-slate-400">Partidas</p>
          <p className="mt-1 font-mono-num text-xl font-bold text-white">{record.gamesPlayed}</p>
        </div>
        <div className="p-3 rounded-2xl bg-[#131b2e] border border-slate-800">
          <p className="text-xs text-slate-400">Frutas</p>
          <p className="mt-1 font-mono-num text-xl font-bold text-white">{record.fruitsSliced}</p>
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-400 text-center">
        {hasHistory
          ? 'Tu mejor marca queda guardada automáticamente en este dispositivo.'
          : 'Aún no hay partidas registradas. Cuando comience la acción, tus marcas aparecerán aquí.'}
      </p>

      <button
        type="button"
        onClick={onClose}
        className="mt-5 w-full min-h-[52px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base tracking-wide active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        VOLVER AL MENÚ
      </button>
    </GameModal>
  );
}
