import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface GameModalProps {
  isOpen: boolean;
  title: string;
  accentColor?: 'amber' | 'cyan' | 'orange';
  onClose: () => void;
  children: ReactNode;
}

export function GameModal({
  isOpen,
  title,
  accentColor = 'amber',
  onClose,
  children,
}: GameModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const accentBorder =
    accentColor === 'cyan'
      ? 'border-cyan-500/40'
      : accentColor === 'orange'
        ? 'border-orange-500/45'
        : 'border-amber-500/40';

  const titleColor =
    accentColor === 'cyan'
      ? 'text-cyan-300'
      : accentColor === 'orange'
        ? 'text-orange-300'
        : 'text-amber-300';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-modal-title"
      className="animate-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-[#04060c]/78"
      onClick={onClose}
    >
      <div
        className={`animate-modal-enter w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0d1322] border ${accentBorder} shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-5 sm:p-7 pb-safe text-slate-100`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-4" aria-hidden="true" />

        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <h2
            id="game-modal-title"
            className={`font-display font-bold text-xl sm:text-2xl tracking-wide ${titleColor}`}
          >
            {title}
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 active:scale-95 transition-all duration-150 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
