import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ShieldX, HeartHandshake, XCircle, ArrowLeft } from 'lucide-react';
import { useSealed } from './store';
import { playSound } from './sound';

interface TamperAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmBreak: (reason: string) => void;
}

export const TamperAlertModal: React.FC<TamperAlertModalProps> = ({ isOpen, onClose, onConfirmBreak }) => {
  const { state, now } = useSealed();
  const session = state.active;
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [selectedReason, setSelectedReason] = useState('Urgent unexpected task');

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(60);
      return;
    }
    playSound.warning();
    const interval = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) {
          clearInterval(interval);
          return 0;
        }
        playSound.tick();
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen || !session) return null;

  const isPledge = session.strength === 'pledge';
  const isLocked = session.strength === 'locked';

  const reasons = [
    'Urgent unexpected task',
    'Finished my work early',
    'Severe anxiety / overwhelm',
    'Need phone for navigation/ticket',
    'Accidentally started',
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.92, opacity: 0 }}
          className="w-full max-w-sm bg-slate-900 border border-rose-500/30 rounded-3xl p-6 text-slate-100 shadow-2xl relative overflow-hidden"
        >
          {/* Subtle emergency background glow */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-rose-500/15 rounded-full blur-3xl pointer-events-none" />

          {/* Icon & Heading */}
          <div className="text-center mb-4">
            <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-100">Take a Deep Breath</h3>
            <p className="text-xs text-slate-400 mt-1">
              Before breaking your seal, pause for 60 seconds of calm reflection.
            </p>
          </div>

          {/* 60s Breathing Ring */}
          <div className="my-5 flex flex-col items-center justify-center">
            <div className="relative w-24 h-24 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90">
                <circle cx="48" cy="48" r="42" className="stroke-slate-800" strokeWidth="6" fill="transparent" />
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  className="stroke-rose-500 transition-all duration-1000 ease-linear"
                  strokeWidth="6"
                  strokeDasharray={264}
                  strokeDashoffset={264 - (264 * secondsLeft) / 60}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              <div className="absolute text-center">
                <span className="text-2xl font-mono font-bold text-rose-400">{secondsLeft}</span>
                <span className="block text-[10px] text-slate-500">seconds</span>
              </div>
            </div>
          </div>

          {/* Stakes / Penalty Warning */}
          {isPledge && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-xs text-rose-300 mb-4 flex items-center gap-2">
              <ShieldX className="w-4 h-4 shrink-0" />
              <span>
                Breaking now forfeits your <strong>{session.stake} pts</strong> pledge stake and resets your active streak.
              </span>
            </div>
          )}

          {isLocked && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs text-amber-300 mb-4 flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 shrink-0" />
              <span>
                Your Trusted Key holder will be notified that you exited during a locked seal.
              </span>
            </div>
          )}

          {/* Reason Selection */}
          <div className="mb-5">
            <label className="text-[11px] font-semibold text-slate-400 block mb-2">Primary reason:</label>
            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {reasons.map(r => (
                <button
                  key={r}
                  onClick={() => setSelectedReason(r)}
                  className={`w-full text-left p-2 rounded-xl text-xs transition-colors flex items-center justify-between ${
                    selectedReason === r
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-slate-800/40 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <span>{r}</span>
                  {selectedReason === r && <span className="w-2 h-2 rounded-full bg-rose-400" />}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <button
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Keep My Seal Intact
            </button>

            <button
              disabled={secondsLeft > 0}
              onClick={() => onConfirmBreak(selectedReason)}
              className={`w-full py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                secondsLeft > 0
                  ? 'bg-slate-800/40 text-slate-600 cursor-not-allowed'
                  : 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-950'
              }`}
            >
              {secondsLeft > 0 ? `Please wait ${secondsLeft}s...` : 'I understand, break seal'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
