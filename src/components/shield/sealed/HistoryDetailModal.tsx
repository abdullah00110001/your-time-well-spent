import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, Clock, Award, ShieldAlert, CheckCircle2, Sparkles } from 'lucide-react';
import { useSealed } from './store';
import { fmtClock } from './points';
import { copy } from './copy';
import type { Session } from './types';

interface HistoryDetailModalProps {
  sessionId: string | null;
  onClose: () => void;
}

/** Maps a Session onto the audit card's accent colours. */
const statusColors: Record<Session['status'], string> = {
  kept: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  ended_early: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  broken: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  released: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  active: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
};

const statusWords: Record<Session['status'], string> = {
  kept: copy.card.kept,
  ended_early: copy.card.endedEarly,
  released: copy.card.released,
  broken: copy.card.broken,
  active: 'Active',
};

export const HistoryDetailModal: React.FC<HistoryDetailModalProps> = ({ sessionId, onClose }) => {
  const { state, apps, memberName } = useSealed();
  if (!sessionId) return null;

  const session = state.sessions.find(s => s.id === sessionId);
  if (!session) return null;

  const totalMinutes = session.durationMin;
  const actualMinutes = Math.round(((session.endsAt ?? session.startedAt) - session.startedAt) / 60000);
  const attempted = Object.entries(session.triedSealed ?? {}).filter(([, n]) => n > 0);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-6 text-slate-100 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusColors[session.status]} capitalize mb-1`}>
                {statusWords[session.status]}
              </span>
              <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-400" />
                {session.label} · {new Date(session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-slate-800/80 text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-2 py-4">
            <div className="p-3 bg-slate-800/40 rounded-2xl border border-slate-800 text-center">
              <Clock className="w-4 h-4 text-sky-400 mx-auto mb-1" />
              <div className="text-xs text-slate-400">Target</div>
              <div className="text-sm font-semibold">{totalMinutes}m</div>
            </div>
            <div className="p-3 bg-slate-800/40 rounded-2xl border border-slate-800 text-center">
              <Award className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <div className="text-xs text-slate-400">Points</div>
              <div className="text-sm font-semibold text-amber-400">+{session.pointsEarned}</div>
            </div>
            <div className="p-3 bg-slate-800/40 rounded-2xl border border-slate-800 text-center">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <div className="text-xs text-slate-400">Completed</div>
              <div className="text-sm font-semibold">{actualMinutes}m</div>
            </div>
          </div>

          {/* Configuration Card */}
          <div className="p-4 bg-slate-800/20 rounded-2xl border border-slate-800 space-y-2 text-xs mb-4">
            <div className="flex justify-between text-slate-400">
              <span>Seal Strength</span>
              <span className="font-medium text-slate-200 uppercase">{session.strength}</span>
            </div>
            {session.keyHolderId && (
              <div className="flex justify-between text-slate-400">
                <span>Key Holder</span>
                <span className="font-medium text-sky-400">{memberName(session.keyHolderId)}</span>
              </div>
            )}
            {session.stake > 0 && (
              <div className="flex justify-between text-slate-400">
                <span>Pledge Stake</span>
                <span className="font-medium text-amber-400">{session.stake} pts</span>
              </div>
            )}
            <div className="flex justify-between text-slate-400">
              <span>Time Window</span>
              <span className="font-mono text-slate-300">
                {fmtClock(session.startedAt)} → {fmtClock(session.endsAt)}
              </span>
            </div>
            {session.releasedByName && (
              <div className="flex justify-between text-slate-400">
                <span>Released by</span>
                <span className="font-medium text-sky-400">{session.releasedByName}</span>
              </div>
            )}
          </div>

          {/* Session Timeline Events */}
          <div className="mb-4">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Session Timeline</h4>
            {session.events.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-500 bg-slate-800/10 rounded-xl">
                No disruptions logged. Pure focus achieved!
              </div>
            ) : (
              <div className="space-y-2">
                {session.events.map((ev, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-800/30 text-xs">
                    <span className="font-mono text-[10px] text-slate-400 shrink-0 mt-0.5">
                      {fmtClock(ev.at)}
                    </span>
                    <div className="flex-1">
                      <span className="text-slate-400">{ev.label}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attempted Sealed Apps */}
          {attempted.length > 0 && (
            <div className="mb-4">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                Interception History
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {attempted.map(([appId, count]) => {
                  const app = apps.find(a => a.id === appId);
                  return (
                    <div key={appId} className="flex items-center justify-between p-2 rounded-xl bg-slate-800/40 text-xs">
                      <span className="text-slate-300 truncate">{app?.name ?? appId}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 font-mono text-[10px]">
                        {count}x
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <button
            onClick={onClose}
            className="w-full py-3 mt-2 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Close Details
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
