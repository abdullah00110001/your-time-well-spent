import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyRound, X, Clock, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { useSealed } from './store';
import { playSound } from './sound';

interface KeyholderRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyholderRequestModal: React.FC<KeyholderRequestModalProps> = ({ isOpen, onClose }) => {
  const { state, requestKey, approveKey, declineKey, verifyCode, sessionCode, memberName } = useSealed();
  const session = state.active;
  const [reason, setReason] = useState('Urgent work communication');
  const [customNote, setCustomNote] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [step, setStep] = useState<'request' | 'waiting' | 'code'>('request');

  if (!isOpen || !session) return null;

  const keyholderName = memberName(session.keyHolderId);

  const handleSendRequest = () => {
    const res = requestKey(reason, customNote);
    if (res === 'sent') {
      playSound.sealLock();
      setStep('waiting');
    }
  };

  const handleCheckCode = () => {
    if (verifyCode(codeInput)) {
      playSound.chimeComplete();
      onClose();
    } else {
      playSound.warning();
      setCodeError(true);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        <motion.div
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.94, opacity: 0 }}
          className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 text-slate-100 shadow-2xl relative"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-100">Trusted Key Request</h3>
                <p className="text-[11px] text-slate-400">Held by {keyholderName}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-full text-slate-400 hover:text-slate-200">
              <X className="w-4 h-4" />
            </button>
          </div>

          {step === 'request' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 font-medium block mb-1.5">Select Reason:</label>
                <select
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  className="w-full p-2.5 bg-slate-800 rounded-xl text-xs text-slate-200 border border-slate-700 focus:outline-none focus:border-sky-500"
                >
                  <option value="Urgent work communication">Urgent work communication</option>
                  <option value="Family emergency">Family emergency</option>
                  <option value="Essential navigation/banking">Essential navigation / banking</option>
                  <option value="Early completion">Early task completion</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 font-medium block mb-1.5">Note to {keyholderName}:</label>
                <textarea
                  rows={2}
                  placeholder="Explain briefly why you need the key..."
                  value={customNote}
                  onChange={e => setCustomNote(e.target.value)}
                  className="w-full p-2.5 bg-slate-800 rounded-xl text-xs text-slate-200 border border-slate-700 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 resize-none"
                />
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-[11px] text-amber-300 flex items-start gap-2">
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>A 5-minute cooling-down period applies before {keyholderName} can approve.</span>
              </div>

              <button
                onClick={handleSendRequest}
                className="w-full py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs transition-all shadow-lg shadow-sky-950"
              >
                Send Unlock Request
              </button>

              <button
                onClick={() => setStep('code')}
                className="w-full py-2 text-center text-xs text-slate-400 hover:text-slate-300"
              >
                Already have an unlock code?
              </button>
            </div>
          )}

          {step === 'waiting' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 mx-auto rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 animate-pulse">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-200">Waiting for {keyholderName}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Request has been dispatched. They can release or give you the 6-digit code.
                </p>
              </div>

              {/* Demo Simulator Helper */}
              <div className="p-3 bg-slate-800/40 rounded-2xl border border-slate-800 text-left space-y-2">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Demo actions:</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      approveKey();
                      onClose();
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-medium border border-emerald-500/30"
                  >
                    Simulate Approve
                  </button>
                  <button
                    onClick={() => {
                      declineKey();
                      setStep('request');
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-medium border border-rose-500/30"
                  >
                    Simulate Decline
                  </button>
                </div>
              </div>

              <button
                onClick={() => setStep('code')}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs hover:bg-slate-700"
              >
                Enter 6-Digit Code Instead
              </button>
            </div>
          )}

          {step === 'code' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                Enter the 6-digit release code provided by {keyholderName}:
              </p>
              {sessionCode && (
                <div className="p-2 bg-slate-800/60 rounded-xl text-center font-mono text-xs text-sky-400 border border-slate-700">
                  Demo hint: Active Code is <span className="font-bold underline">{sessionCode}</span>
                </div>
              )}
              <input
                type="text"
                maxLength={6}
                placeholder="000000"
                value={codeInput}
                onChange={e => {
                  setCodeInput(e.target.value);
                  setCodeError(false);
                }}
                className={`w-full text-center tracking-widest font-mono text-lg py-2.5 bg-slate-800 rounded-xl border ${
                  codeError ? 'border-rose-500 text-rose-300' : 'border-slate-700 text-slate-100'
                } focus:outline-none focus:border-sky-500`}
              />
              {codeError && (
                <p className="text-[11px] text-rose-400 text-center flex items-center justify-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Invalid unlock code
                </p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setStep('request')}
                  className="w-1/3 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs"
                >
                  Back
                </button>
                <button
                  onClick={handleCheckCode}
                  className="flex-1 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs"
                >
                  Verify & Unlock
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
