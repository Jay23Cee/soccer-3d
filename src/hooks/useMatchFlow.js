import { useEffect } from "react";
import { GAME_STATES } from "../config/gameConfig";
import { shouldEnterHalftime } from "../match/rules/rulesEngine";

export default function useMatchFlow({
  currentHalf,
  gameState,
  halftimeTriggeredRef,
  onFullTime,
  onHalftimeBoundary,
  replayActive,
  setTimeLeft,
  timeLeft,
}) {
  useEffect(() => {
    if (gameState !== GAME_STATES.IN_PLAY || replayActive) {
      return undefined;
    }

    const timer = setInterval(() => {
      setTimeLeft((previous) => {
        if (previous <= 1) {
          onFullTime?.();
          return 0;
        }

        return previous - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState, onFullTime, replayActive, setTimeLeft]);

  useEffect(() => {
    if (
      !shouldEnterHalftime({
        gameState,
        currentHalf,
        halftimeTriggered: halftimeTriggeredRef.current,
        timeLeft,
      })
    ) {
      return;
    }

    halftimeTriggeredRef.current = true;
    onHalftimeBoundary?.();
  }, [currentHalf, gameState, halftimeTriggeredRef, onHalftimeBoundary, timeLeft]);
}
