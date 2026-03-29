import { useCallback, useEffect, useRef, useState } from "react";
import { HALFTIME_CONFIG } from "../config/gameConfig";

function createInitialHalftimeState() {
  return {
    active: false,
    canSkip: false,
    skipped: false,
    secondHalfSetupPending: false,
    replayCutoverTriggered: false,
  };
}

export default function usePresentationFlow() {
  const [halftimeState, setHalftimeState] = useState(() => createInitialHalftimeState());
  const completionTimerRef = useRef(null);
  const skipEnableTimerRef = useRef(null);
  const completionRef = useRef(null);
  const halftimeStateRef = useRef(createInitialHalftimeState());

  const clearTimers = useCallback(() => {
    if (completionTimerRef.current) {
      clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
    if (skipEnableTimerRef.current) {
      clearTimeout(skipEnableTimerRef.current);
      skipEnableTimerRef.current = null;
    }
  }, []);

  const finishHalftimeTransition = useCallback(
    ({ skipped = false } = {}) => {
      const completion = completionRef.current;
      clearTimers();
      completionRef.current = null;
      const nextState = {
        active: false,
        canSkip: false,
        skipped,
        secondHalfSetupPending: false,
        replayCutoverTriggered: false,
      };
      halftimeStateRef.current = nextState;
      setHalftimeState(nextState);
      completion?.({ skipped });
    },
    [clearTimers]
  );

  const beginHalftimeTransition = useCallback(
    ({ interruptedReplay = false, onComplete = null } = {}) => {
      clearTimers();
      completionRef.current = onComplete;
      const nextState = {
        active: true,
        canSkip: false,
        skipped: false,
        secondHalfSetupPending: true,
        replayCutoverTriggered: interruptedReplay,
      };
      halftimeStateRef.current = nextState;
      setHalftimeState(nextState);

      skipEnableTimerRef.current = setTimeout(() => {
        skipEnableTimerRef.current = null;
        if (!halftimeStateRef.current.active) {
          return;
        }

        const updatedState = { ...halftimeStateRef.current, canSkip: true };
        halftimeStateRef.current = updatedState;
        setHalftimeState(updatedState);
      }, HALFTIME_CONFIG.SKIP_ENABLE_DELAY_MS);

      completionTimerRef.current = setTimeout(() => {
        completionTimerRef.current = null;
        finishHalftimeTransition();
      }, HALFTIME_CONFIG.DURATION_MS);
    },
    [clearTimers, finishHalftimeTransition]
  );

  const skipHalftime = useCallback(() => {
    if (!halftimeStateRef.current.active || !halftimeStateRef.current.canSkip) {
      return false;
    }

    finishHalftimeTransition({ skipped: true });
    return true;
  }, [finishHalftimeTransition]);

  const resetPresentationFlow = useCallback(() => {
    clearTimers();
    completionRef.current = null;
    const nextState = createInitialHalftimeState();
    halftimeStateRef.current = nextState;
    setHalftimeState(nextState);
  }, [clearTimers]);

  useEffect(() => clearTimers, [clearTimers]);

  return {
    halftimeState,
    beginHalftimeTransition,
    resetPresentationFlow,
    skipHalftime,
  };
}
