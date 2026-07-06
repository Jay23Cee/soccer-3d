import { useEffect } from "react";

export default function useSoccerTestApi({
  createSnapshot,
  enabled,
  handleGoal,
  handleOutOfBounds,
  releaseShotCharge,
  setInputModeOverride,
  setLandingScreen,
  setActivePlayerId,
  startShotCharge,
  setTimeLeft,
  skipHalftime,
  stageE2EScenario,
  triggerPass,
  triggerTackle,
}) {
  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    if (window.__SOCCER_E2E__ !== true || !enabled) {
      delete window.__SOCCER_TEST_API__;
      return undefined;
    }

    window.__SOCCER_TEST_API__ = {
      getSnapshot: () => createSnapshot(),
      setActivePlayerId: (nextActivePlayerId) => {
        setActivePlayerId(nextActivePlayerId);
      },
      setInputModeOverride: (nextInputModeOverride) => {
        setInputModeOverride(nextInputModeOverride);
      },
      setLandingScreen: (nextLandingScreen) => {
        setLandingScreen(nextLandingScreen);
      },
      setTimeLeft: (nextTimeLeft) => {
        const safeTimeLeft = Number.isFinite(nextTimeLeft)
          ? Math.max(0, Math.round(nextTimeLeft))
          : 0;
        setTimeLeft(safeTimeLeft);
      },
      skipHalftime: () => {
        skipHalftime();
      },
      stageScenario: (scenarioName) => {
        stageE2EScenario(scenarioName);
      },
      triggerGoal: (goalId) => {
        handleGoal(goalId);
      },
      triggerOutOfBounds: (outOfBoundsSnapshot) => {
        handleOutOfBounds(outOfBoundsSnapshot);
      },
      triggerPhysicalGoal: (goalSide) => {
        handleGoal(goalSide);
      },
      triggerPlayerPass: () => {
        triggerPass();
      },
      triggerTackle: () => {
        triggerTackle();
      },
      startShotCharge: () => {
        startShotCharge();
      },
      releaseShotCharge: () => {
        releaseShotCharge();
      },
    };

    return () => {
      delete window.__SOCCER_TEST_API__;
    };
  }, [
    createSnapshot,
    enabled,
    handleGoal,
    handleOutOfBounds,
    releaseShotCharge,
    setInputModeOverride,
    setLandingScreen,
    setActivePlayerId,
    startShotCharge,
    setTimeLeft,
    skipHalftime,
    stageE2EScenario,
    triggerPass,
    triggerTackle,
  ]);
}
