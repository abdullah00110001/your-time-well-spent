import React, { useState } from 'react';
import { Screen, PrimaryButton, GhostButton, MicroLabel } from './ui';
import { useSealed } from './store';
import { copy } from './copy';
import { KeyRound, CheckCircle, XCircle } from 'lucide-react';

export function KeyholderView() {
  const { state, back, memberName, requestKey, approveKey, declineKey, pendingRequest, sessionCode, verifyCode } = useSealed();
  const [reason, setReason] = useState('emergency');
  const [enteredCode, setEnteredCode] = useState('');

  const active = state.active;
  const holderName = active?.keyHolderId ? memberName(active.keyHolderId) : 'Key Holder';
  const c = copy.keyholder;

  return (
    <Screen title={c.title} subtitle={`Held by ${holderName}`} onBack={back}>
      <div className="lantern-panel p-4 space-y-4">
        <div>
          <MicroLabel>{c.reasonTitle}</MicroLabel>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['emergency', 'family', 'work', 'health'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`p-2 rounded-lg text-xs font-bold border text-left capitalize ${
                  reason === r ? 'border-primary bg-primary/10 text-primary' : 'border-border'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {!pendingRequest && (
          <PrimaryButton onClick={() => requestKey(reason, '')}>
            {c.requestAction}
          </PrimaryButton>
        )}

        {pendingRequest && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-center space-y-3">
            <p className="text-xs font-bold text-foreground">Waiting for {holderName}...</p>
            <p className="text-[11px] text-muted-foreground">{c.cooldownHint(5)}</p>

            {/* Simulation controls for demo/testing */}
            <div className="pt-2 border-t border-border flex justify-center gap-2">
              <button
                type="button"
                onClick={approveKey}
                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1"
              >
                <CheckCircle className="h-3 w-3" /> Simulate Approve
              </button>
              <button
                type="button"
                onClick={declineKey}
                className="px-3 py-1.5 rounded-lg bg-muted text-muted-foreground text-xs font-bold flex items-center gap-1"
              >
                <XCircle className="h-3 w-3" /> Decline
              </button>
            </div>
          </div>
        )}

        {/* Enter Code Option */}
        <div className="pt-3 border-t border-border space-y-2">
          <MicroLabel>Release Code</MicroLabel>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="6-digit code"
              value={enteredCode}
              onChange={(e) => setEnteredCode(e.target.value)}
              className="flex-1 rounded-xl border border-border bg-card px-3 py-2 text-xs font-mono"
            />
            <PrimaryButton onClick={() => verifyCode(enteredCode)}>Unlock</PrimaryButton>
          </div>
        </div>
      </div>
    </Screen>
  );
}
