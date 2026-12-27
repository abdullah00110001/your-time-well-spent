import React, { useState } from 'react';
import { useSealed } from './store';
import { SetupSheet } from './SetupSheet';
import { SessionView } from './SessionView';
import { KeyholderView } from './KeyholderView';
import { ResultView } from './ResultView';
import { HistoryView } from './HistoryView';
import { SealedAppModal } from './SealedAppModal';
import { HistoryDetailModal } from './HistoryDetailModal';
import { TamperAlertModal } from './TamperAlertModal';
import { KeyholderRequestModal } from './KeyholderRequestModal';

export const SealedOverlay: React.FC = () => {
  const {
    view,
    back,
    state,
    openHistoryId,
    setOpenHistoryId,
    endSession,
    sealedPeek,
  } = useSealed();

  const [showTamperModal, setShowTamperModal] = useState(false);
  const [showKeyRequestModal, setShowKeyRequestModal] = useState(false);

  return (
    <>
      {/* Primary Fullscreen Views */}
      {view === 'setup' && <SetupSheet />}
      {view === 'session' && state.active && <SessionView />}
      {view === 'keyholder' && <KeyholderView />}
      {view === 'result' && <ResultView />}
      {view === 'history' && <HistoryView />}

      {/* Sealed App Interception Gate */}
      {sealedPeek && <SealedAppModal />}

      {/* Session History Audit Detail */}
      {openHistoryId && (
        <HistoryDetailModal
          sessionId={openHistoryId}
          onClose={() => setOpenHistoryId(null)}
        />
      )}

      {/* Tamper / Grace Period Modal */}
      <TamperAlertModal
        isOpen={showTamperModal}
        onClose={() => setShowTamperModal(false)}
        onConfirmBreak={reason => {
          setShowTamperModal(false);
          endSession('tampering_force_stop');
        }}
      />

      {/* Trusted Key Request Modal */}
      <KeyholderRequestModal
        isOpen={showKeyRequestModal}
        onClose={() => setShowKeyRequestModal(false)}
      />
    </>
  );
};
