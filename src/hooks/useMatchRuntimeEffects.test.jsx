import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createInitialPlayerStates,
  createShotMeterState,
  INITIAL_TEAM_ATTACK_DIRECTIONS,
} from "../app/appHelpers";
import {
  GAME_STATES,
  PLAYER_IDS,
  TEAM_IDS,
} from "../config/gameConfig";
import { MATCH_EVENT_TYPES } from "../match/events";
import { RESTART_TYPES } from "../match/restarts";
import useMatchRuntimeEffects from "./useMatchRuntimeEffects";

function createMediaQueryList(matches = false) {
  return {
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
}

function createKeeperPuntSequence(sequenceId) {
  const originPlayerStates = createInitialPlayerStates(INITIAL_TEAM_ATTACK_DIRECTIONS);
  const targetPlayerStates = PLAYER_IDS.reduce((result, playerId, index) => {
    const state = originPlayerStates[playerId];
    result[playerId] = {
      ...state,
      position: [state.position[0] + index + 1, state.position[1], state.position[2] - index - 1],
    };
    return result;
  }, {});

  return {
    holdUntilMs: 100,
    id: sequenceId,
    keeperPlayerId: "keeper-team-one",
    originPlayerStates,
    restartSetup: {
      playerStates: targetPlayerStates,
      receiverId: "player_one",
      receiverPosition: [0, 0, 18],
    },
    startedAtMs: 0,
    targetGoalkeeperStates: {
      teamOne: {
        playerId: "keeper-team-one",
        position: [0, 0, 70],
        rotation: [0, Math.PI, 0],
        teamId: TEAM_IDS.TEAM_ONE,
      },
      teamTwo: {
        playerId: "keeper-team-two",
        position: [0, 0, -70],
        rotation: [0, 0, 0],
        teamId: TEAM_IDS.TEAM_TWO,
      },
    },
    targetPlayerStates,
    teamId: TEAM_IDS.TEAM_ONE,
  };
}

function MatchRuntimeEffectsHarness({
  actionRef,
  clearComboState,
  comboExpiresAtRef,
  comboPauseRemainingRef,
  initialComboStreak,
  emitTelemetryEvent,
  initialGameState,
  initialPendingRestart,
  keeperPuntSequenceRef,
  nowMs,
  onSnapshot,
  pendingKickoffRef,
  possessionState,
  replayActive,
  replayDirectorRef,
  resetReplayPresentationState,
  setBallActionCommand,
  setMatchStats,
  startKeeperPuntRestart,
  ballSnapshot = null,
}) {
  const [activeBoost, setActiveBoost] = React.useState({
    type: "speed",
  });
  const [activePowerZone, setActivePowerZone] = React.useState({
    id: "zone-1",
  });
  const [comboStreak, setComboStreak] = React.useState(initialComboStreak);
  const [comboTimeLeftMs, setComboTimeLeftMs] = React.useState(0);
  const [gameState, setGameState] = React.useState(initialGameState);
  const [goalkeeperState, setGoalkeeperState] = React.useState({
    teamOne: {
      playerId: "keeper-team-one",
      position: [0, 0, 72.5],
      rotation: [0, Math.PI, 0],
      teamId: TEAM_IDS.TEAM_ONE,
    },
    teamTwo: {
      playerId: "keeper-team-two",
      position: [0, 0, -72.5],
      rotation: [0, 0, 0],
      teamId: TEAM_IDS.TEAM_TWO,
    },
  });
  const [matchEvent, setMatchEvent] = React.useState(null);
  const [pendingRestart, setPendingRestartState] = React.useState(initialPendingRestart);
  const [playerStates, setPlayerStatesState] = React.useState(() =>
    createInitialPlayerStates(INITIAL_TEAM_ATTACK_DIRECTIONS)
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);
  const [qualityMode, setQualityMode] = React.useState("desktop");
  const [shotMeterState, setShotMeterState] = React.useState(() =>
    createShotMeterState({
      canShoot: true,
      chargeRatio: 0.4,
      isCharging: true,
    })
  );

  const setPendingRestart = React.useCallback((nextValue) => {
    setPendingRestartState((currentValue) =>
      typeof nextValue === "function" ? nextValue(currentValue) : nextValue
    );
  }, []);

  const setPlayerStates = React.useCallback((nextValue) => {
    setPlayerStatesState((currentValue) =>
      typeof nextValue === "function" ? nextValue(currentValue) : nextValue
    );
  }, []);

  const handleClearComboState = React.useCallback(() => {
    clearComboState();
    comboExpiresAtRef.current = 0;
    comboPauseRemainingRef.current = 0;
    setComboStreak(0);
    setComboTimeLeftMs(0);
  }, [clearComboState, comboExpiresAtRef, comboPauseRemainingRef]);

  React.useEffect(() => {
    actionRef.current = {
      setGameState,
      setPendingRestart,
    };
  }, [actionRef, setGameState, setPendingRestart]);

  React.useEffect(() => {
    onSnapshot({
      activeBoost,
      activePowerZone,
      comboTimeLeftMs,
      gameState,
      goalkeeperState,
      matchEvent,
      pendingRestart,
      playerStates,
      prefersReducedMotion,
      qualityMode,
      shotMeterState,
    });
  }, [
    activeBoost,
    activePowerZone,
    comboTimeLeftMs,
    gameState,
    goalkeeperState,
    matchEvent,
    onSnapshot,
    pendingRestart,
    playerStates,
    prefersReducedMotion,
    qualityMode,
    shotMeterState,
  ]);

  useMatchRuntimeEffects({
    ballSnapshot,
    clearComboState: handleClearComboState,
    comboExpiresAtRef,
    comboPauseRemainingRef,
    comboStreak,
    emitTelemetryEvent,
    gameState,
    keeperPuntSequenceRef,
    nowMs,
    pendingKickoffRef,
    pendingRestart,
    possessionState,
    replayActive,
    replayDirectorRef,
    resetReplayPresentationState,
    setActiveBoost,
    setActivePowerZone,
    setBallActionCommand,
    setComboTimeLeftMs,
    setGoalkeeperState,
    setMatchEvent,
    setMatchStats,
    setPendingRestart,
    setPlayerStates,
    setPrefersReducedMotion,
    setQualityMode,
    setShotMeterState,
    startKeeperPuntRestart,
  });

  return null;
}

function renderMatchRuntimeEffects(overrides = {}) {
  let latestSnapshot = null;
  const actionRef = {
    current: null,
  };
  const clearComboState = vi.fn();
  const comboExpiresAtRef = {
    current: overrides.comboExpiresAt ?? 0,
  };
  const comboPauseRemainingRef = {
    current: overrides.comboPauseRemaining ?? 0,
  };
  const emitTelemetryEvent = vi.fn((type) => ({
    id: `${type}-1`,
  }));
  const keeperPuntSequenceRef = {
    current: overrides.keeperPuntSequence || null,
  };
  const pendingKickoffRef = {
    current: null,
  };
  const replayDirectorRef = {
    current: {
      clearLiveBuffer: vi.fn(),
    },
  };
  const resetReplayPresentationState = vi.fn();
  const setBallActionCommand = vi.fn();
  const setMatchStats = vi.fn();
  const startKeeperPuntRestart = vi.fn();
  const coarseQuery = overrides.coarseQuery || createMediaQueryList(false);
  const motionQuery = overrides.motionQuery || createMediaQueryList(false);

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query) => {
      if (query === "(pointer: coarse)") {
        return coarseQuery;
      }

      if (query === "(prefers-reduced-motion: reduce)") {
        return motionQuery;
      }

      return createMediaQueryList(false);
    }),
  });

  const result = render(
    <MatchRuntimeEffectsHarness
      actionRef={actionRef}
      ballSnapshot={overrides.ballSnapshot}
      clearComboState={clearComboState}
      comboExpiresAtRef={comboExpiresAtRef}
      comboPauseRemainingRef={comboPauseRemainingRef}
      initialComboStreak={overrides.comboStreak ?? 0}
      emitTelemetryEvent={emitTelemetryEvent}
      initialGameState={overrides.initialGameState ?? GAME_STATES.IDLE}
      initialPendingRestart={overrides.initialPendingRestart ?? null}
      keeperPuntSequenceRef={keeperPuntSequenceRef}
      nowMs={overrides.nowMs || (() => Date.now())}
      onSnapshot={(nextSnapshot) => {
        latestSnapshot = nextSnapshot;
      }}
      pendingKickoffRef={pendingKickoffRef}
      possessionState={overrides.possessionState ?? null}
      replayActive={overrides.replayActive ?? false}
      replayDirectorRef={replayDirectorRef}
      resetReplayPresentationState={resetReplayPresentationState}
      setBallActionCommand={setBallActionCommand}
      setMatchStats={setMatchStats}
      startKeeperPuntRestart={startKeeperPuntRestart}
    />
  );

  return {
    ...result,
    actionRef,
    clearComboState,
    coarseQuery,
    comboExpiresAtRef,
    comboPauseRemainingRef,
    emitTelemetryEvent,
    getSnapshot: () => latestSnapshot,
    motionQuery,
    pendingKickoffRef,
    replayDirectorRef,
    resetReplayPresentationState,
    setBallActionCommand,
    setMatchStats,
    startKeeperPuntRestart,
  };
}

describe("useMatchRuntimeEffects", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    vi.useRealTimers();

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  test("cleans up the staged keeper-punt interval when the restart state changes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    const sequence = createKeeperPuntSequence("restart-keeper-punt");
    const { actionRef, getSnapshot, setBallActionCommand } = renderMatchRuntimeEffects({
      initialGameState: GAME_STATES.PAUSED,
      initialPendingRestart: {
        id: sequence.id,
        progress: 0,
        status: "staged",
        type: RESTART_TYPES.KEEPER_PUNT,
      },
      keeperPuntSequence: sequence,
    });

    act(() => {
      vi.advanceTimersByTime(32);
    });

    expect(getSnapshot().pendingRestart).toMatchObject({
      id: sequence.id,
      status: "staged",
    });

    act(() => {
      actionRef.current.setPendingRestart(null);
    });

    act(() => {
      vi.advanceTimersByTime(160);
    });

    expect(getSnapshot().pendingRestart).toBeNull();
    expect(setBallActionCommand).not.toHaveBeenCalled();
  });

  test("pauses and resumes the combo countdown across paused gameplay", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    const { actionRef, clearComboState, comboExpiresAtRef, comboPauseRemainingRef, getSnapshot } =
      renderMatchRuntimeEffects({
        comboStreak: 2,
        initialGameState: GAME_STATES.IN_PLAY,
      });

    act(() => {
      vi.advanceTimersByTime(120);
    });

    expect(comboExpiresAtRef.current).toBeGreaterThan(0);
    expect(getSnapshot().comboTimeLeftMs).toBeGreaterThan(0);

    act(() => {
      actionRef.current.setGameState(GAME_STATES.PAUSED);
    });

    const pausedRemainingMs = comboPauseRemainingRef.current;
    expect(pausedRemainingMs).toBeGreaterThan(0);
    expect(comboExpiresAtRef.current).toBe(0);
    expect(getSnapshot().comboTimeLeftMs).toBe(pausedRemainingMs);

    act(() => {
      actionRef.current.setGameState(GAME_STATES.IN_PLAY);
    });

    expect(comboPauseRemainingRef.current).toBe(0);
    expect(comboExpiresAtRef.current).toBeGreaterThan(Date.now());

    act(() => {
      vi.advanceTimersByTime(pausedRemainingMs + 120);
    });

    expect(clearComboState).toHaveBeenCalled();
  });

  test("runs the full-time cleanup side effects exactly once when the match ends", () => {
    const {
      actionRef,
      clearComboState,
      emitTelemetryEvent,
      getSnapshot,
      replayDirectorRef,
      resetReplayPresentationState,
    } = renderMatchRuntimeEffects({
      initialGameState: GAME_STATES.IN_PLAY,
    });

    act(() => {
      actionRef.current.setGameState(GAME_STATES.ENDED);
    });

    expect(emitTelemetryEvent).toHaveBeenCalledTimes(1);
    expect(emitTelemetryEvent).toHaveBeenCalledWith(MATCH_EVENT_TYPES.END);
    expect(resetReplayPresentationState).toHaveBeenCalledTimes(1);
    expect(replayDirectorRef.current.clearLiveBuffer).toHaveBeenCalledTimes(1);
    expect(clearComboState).toHaveBeenCalledTimes(1);
    expect(getSnapshot()).toMatchObject({
      activeBoost: null,
      activePowerZone: null,
      gameState: GAME_STATES.ENDED,
      matchEvent: {
        id: `${MATCH_EVENT_TYPES.END}-1`,
        type: MATCH_EVENT_TYPES.END,
      },
      shotMeterState: createShotMeterState(),
    });

    act(() => {
      actionRef.current.setPendingRestart({
        id: "restart-1",
        type: RESTART_TYPES.KICKOFF,
      });
    });

    expect(emitTelemetryEvent).toHaveBeenCalledTimes(1);
    expect(resetReplayPresentationState).toHaveBeenCalledTimes(1);
    expect(replayDirectorRef.current.clearLiveBuffer).toHaveBeenCalledTimes(1);
    expect(clearComboState).toHaveBeenCalledTimes(1);
  });

  test("registers and cleans up reduced-motion and resize listeners on unmount", () => {
    const addWindowListenerSpy = vi.spyOn(window, "addEventListener");
    const removeWindowListenerSpy = vi.spyOn(window, "removeEventListener");
    const coarseQuery = createMediaQueryList(true);
    const motionQuery = createMediaQueryList(true);

    const { coarseQuery: registeredCoarseQuery, motionQuery: registeredMotionQuery, unmount } =
      renderMatchRuntimeEffects({
        coarseQuery,
        motionQuery,
      });

    expect(addWindowListenerSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(registeredCoarseQuery.addEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function)
    );
    expect(registeredMotionQuery.addEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function)
    );

    unmount();

    expect(removeWindowListenerSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(registeredCoarseQuery.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function)
    );
    expect(registeredMotionQuery.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function)
    );
  });
});
